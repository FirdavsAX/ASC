import React, { useRef, useState, useEffect, useCallback } from 'react';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import '@tensorflow/tfjs';

import StatusBar from './components/StatusBar';
import AdversarialLayer from './components/AdversarialLayer';
import Dashboard from './components/Dashboard';
import CameraControls from './components/CameraControls';
import ModelSelector from './components/ModelSelector';
import { applyNoiseToBuffer } from './utils/adversarialUtils';
import { useBenchmark } from './hooks/useBenchmark';

const DETECTION_INTERVAL_MS = 150;

export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const modelRef = useRef(null);
  const animFrameRef = useRef(null);
  const lastDetectRef = useRef(0);
  const fpsRef = useRef({ frames: 0, lastTime: 0 });

  const attackActiveRef = useRef(false);
  const intensityRef = useRef(0.45);
  const modeRef = useRef('fgsm');

  const [modelLoaded, setModelLoaded] = useState(false);
  const [selectedBase, setSelectedBase] = useState('mobilenet_v2');
  const [cameraActive, setCameraActive] = useState(false);
  const [detections, setDetections] = useState([]);
  const [attackActive, _setAttackActive] = useState(false);
  const [attackMode, _setAttackMode] = useState('fgsm');
  const [intensity, _setIntensity] = useState(0.45);
  const [metrics, setMetrics] = useState({
    fps: 0,
    avgConfidence: 0,
    count: 0,
  });

  const { runBenchmark, benchmarkResults, collectConfidence } = useBenchmark(
    cameraActive,
    modelRef,
    (val) => {
      attackActiveRef.current = val;
      _setAttackActive(val);
    },
    (val) => {
      modeRef.current = val;
      _setAttackMode(val);
    },
    (val) => {
      intensityRef.current = val;
      _setIntensity(val);
    },
  );

  const setAttackActive = (val) => {
    attackActiveRef.current = val;
    _setAttackActive(val);
  };
  const setAttackMode = (val) => {
    modeRef.current = val;
    _setAttackMode(val);
  };
  const setIntensity = (val) => {
    intensityRef.current = val;
    _setIntensity(val);
  };

  useEffect(() => {
    let isMounted = true;

    const loadSelectedModel = async () => {
      setModelLoaded(false);
      try {
        console.log(`Loading: ${selectedBase}...`);
        const model = await cocoSsd.load({ base: selectedBase });
        if (isMounted) {
          modelRef.current = model;
          setModelLoaded(true);
          console.log(`${selectedBase} loaded successfully!`);
        }
      } catch (err) {
        console.error('Model loading error:', err);
      }
    };

    loadSelectedModel();

    return () => {
      isMounted = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [selectedBase]);

  const toggleCamera = async () => {
    if (cameraActive) {
      videoRef.current?.srcObject?.getTracks().forEach((t) => t.stop());
      if (videoRef.current) videoRef.current.srcObject = null;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
      setCameraActive(false);
      setDetections([]);
    } else {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { width: 640, height: 480 },
        });
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          videoRef.current.onloadedmetadata = () => {
            videoRef.current.play();
            setCameraActive(true);
            startDetectionLoop();
          };
        }
      } catch {
        alert('Camera permission denied!');
      }
    }
  };

  const startDetectionLoop = useCallback(() => {
    const detect = async (timestamp) => {
      animFrameRef.current = requestAnimationFrame(detect);

      const fps_c = fpsRef.current;
      if (fps_c.lastTime === 0) fps_c.lastTime = timestamp;
      fps_c.frames++;
      const elapsed = timestamp - fps_c.lastTime;
      if (elapsed >= 1000) {
        const fps = Math.round((fps_c.frames * 1000) / elapsed);
        fps_c.frames = 0;
        fps_c.lastTime = timestamp;
        setMetrics((m) => ({ ...m, fps }));
      }

      if (timestamp - lastDetectRef.current < DETECTION_INTERVAL_MS) return;
      lastDetectRef.current = timestamp;

      const video = videoRef.current;
      if (!video || !modelRef.current || video.readyState !== 4) return;

      const offscreen = document.createElement('canvas');
      offscreen.width = 640;
      offscreen.height = 480;
      const offCtx = offscreen.getContext('2d');
      offCtx.drawImage(video, 0, 0, 640, 480);

      if (attackActiveRef.current) {
        applyNoiseToBuffer(
          offCtx,
          intensityRef.current,
          modeRef.current,
          timestamp,
        );
      }

      const predictions = await modelRef.current.detect(offscreen);

      const displayCtx = canvasRef.current?.getContext('2d');
      if (displayCtx) drawBoxes(displayCtx, predictions);

      setDetections(predictions);

      const avg = predictions.length
        ? predictions.reduce((s, p) => s + p.score, 0) / predictions.length
        : 0;
      setMetrics((m) => ({
        ...m,
        avgConfidence: parseFloat((avg * 100).toFixed(1)),
        count: predictions.length,
      }));

      if (attackActiveRef.current) {
        collectConfidence(avg);
      }
    };

    animFrameRef.current = requestAnimationFrame(detect);
  }, [collectConfidence]);

  function drawBoxes(ctx, predictions) {
    ctx.clearRect(0, 0, 640, 480);
    predictions.forEach((p) => {
      if (p.score < 0.2) return;
      const [x, y, w, h] = p.bbox;
      const color =
        p.score > 0.6 ? '#00ff88' : p.score > 0.4 ? '#ffcc00' : '#ff4560';
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, w, h);
      const label = `${p.class} ${Math.round(p.score * 100)}%`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = color;
      ctx.fillRect(x, y > 22 ? y - 22 : 0, tw + 10, 22);
      ctx.fillStyle = '#000';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(label, x + 5, y > 22 ? y - 6 : 14);
    });
  }

  return (
    <div
      style={{
        padding: '20px',
        maxWidth: '1200px',
        margin: '0 auto',
        minHeight: '100vh',
      }}
    >
      <StatusBar
        modelLoaded={modelLoaded}
        cameraActive={cameraActive}
        fps={metrics.fps}
      />

      <header style={{ textAlign: 'center', marginBottom: '30px' }}>
        <h1
          style={{
            fontFamily: 'Syne',
            fontSize: '3rem',
            margin: '10px 0',
            color: 'var(--accent)',
          }}
        >
          SENTINEL<span style={{ color: '#fff' }}>AI</span>
        </h1>
        <p style={{ color: 'var(--text-dim)', letterSpacing: '2px' }}>
          SMART CAMERA SECURITY ASSESSMENT
        </p>
      </header>

      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '1fr 350px',
          gap: '30px',
        }}
      >
        <section>
          <div
            style={{
              position: 'relative',
              width: '640px',
              height: '480px',
              background: '#000',
              borderRadius: '12px',
              overflow: 'hidden',
              border: '1px solid var(--border)',
              boxShadow: '0 0 20px rgba(0,212,255,0.1)',
            }}
          >
            <video
              ref={videoRef}
              style={{
                position: 'absolute',
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                zIndex: 1,
              }}
              muted
              playsInline
            />

            {attackActive && (
              <AdversarialLayer intensity={intensity} mode={attackMode} />
            )}

            <canvas
              ref={canvasRef}
              width={640}
              height={480}
              style={{
                position: 'absolute',
                top: 0,
                left: 0,
                zIndex: 4,
                pointerEvents: 'none',
              }}
            />

            {!cameraActive && (
              <div
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 5,
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'center',
                  alignItems: 'center',
                  background: 'rgba(6,10,15,0.85)',
                  color: 'var(--text-dim)',
                  gap: '8px',
                }}
              >
                <span style={{ fontSize: '3rem', opacity: 0.25 }}>⬡</span>
                <span>
                  {modelLoaded ? 'Start the system' : 'Model loading...'}
                </span>
              </div>
            )}
          </div>

          <div style={{ marginTop: '20px' }}>
            <button
              onClick={toggleCamera}
              disabled={!modelLoaded}
              style={{
                padding: '15px 30px',
                borderRadius: '8px',
                border: 'none',
                background: cameraActive ? 'var(--danger)' : 'var(--accent)',
                color: '#000',
                fontWeight: 'bold',
                cursor: 'pointer',
                transition: '0.3s',
              }}
            >
              {cameraActive
                ? "⏹ TIZIMNI TO'XTATISH"
                : '▶ TIZIMNI ISHGA TUSHIRISH'}
            </button>
          </div>

          <CameraControls
            attackMode={attackMode}
            setAttackMode={setAttackMode}
            intensity={intensity}
            setIntensity={setIntensity}
            attackActive={attackActive}
            setAttackActive={setAttackActive}
            runBenchmark={runBenchmark}
            cameraActive={cameraActive}
          />

          <ModelSelector
            selectedBase={selectedBase}
            setSelectedBase={setSelectedBase}
            modelLoaded={modelLoaded}
            cameraActive={cameraActive}
          />
        </section>

        <section>
          <Dashboard
            metrics={metrics}
            attackActive={attackActive}
            detections={detections}
            benchmarkResults={benchmarkResults}
          />
        </section>
      </div>
    </div>
  );
}
