import React, { useRef, useState, useEffect, useCallback } from 'react';
import * as cocoSsd from '@tensorflow-models/coco-ssd';
import '@tensorflow/tfjs';

import StatusBar from './components/StatusBar';
import AdversarialLayer from './components/AdversarialLayer';
import Dashboard from './components/Dashboard';

const DETECTION_INTERVAL_MS = 150;

// ─────────────────────────────────────────────────────────────────────────────
// BUG FIX #2: applyNoiseToBuffer — offscreen canvas piksellariga
// to'g'ridan-to'g'ri shovqin qo'shadi. Model aynan shu "zaharlangan"
// tasvirni ko'radi — foydalanuvchi emas.
// ─────────────────────────────────────────────────────────────────────────────
function applyNoiseToBuffer(ctx, intensity, mode, timestamp) {
  const W = ctx.canvas.width;
  const H = ctx.canvas.height;
  const imageData = ctx.getImageData(0, 0, W, H);
  const data = imageData.data;
  const t = timestamp / 1000;

  if (mode === 'fgsm') {
    // FGSM: x_adv = x + ε · sign(∇_x J(θ, x, y))
    // Gradient sign → sinusoidal vektor maydoni bilan approksimasiya
    const epsilon = intensity;
    const blockSize = 4;
    for (let y = 0; y < H; y += blockSize) {
      for (let x = 0; x < W; x += blockSize) {
        const gx = Math.sign(
          Math.sin(x * 0.05 + t * 0.7) + Math.cos(y * 0.08 + t * 0.5),
        );
        const gy = Math.sign(
          Math.cos(x * 0.07 - t * 0.6) + Math.sin(y * 0.04 + t * 0.8),
        );
        const dR = Math.round(gx * epsilon * 60);
        const dG = Math.round(gy * epsilon * 60);
        const dB = Math.round((gx + gy) * 0.5 * epsilon * 60);
        for (let dy = 0; dy < blockSize && y + dy < H; dy++) {
          for (let dx = 0; dx < blockSize && x + dx < W; dx++) {
            const i = ((y + dy) * W + (x + dx)) * 4;
            data[i] = clamp(data[i] + dR);
            data[i + 1] = clamp(data[i + 1] + dG);
            data[i + 2] = clamp(data[i + 2] + dB);
          }
        }
      }
    }
  } else if (mode === 'patch') {
    // Adversarial Patch: burchaklarga yuqori kontrastli naqsh qo'yish
    const patchW = Math.round(W * 0.22 * (0.8 + intensity * 0.4));
    const patchH = Math.round(H * 0.22 * (0.8 + intensity * 0.4));
    const patches = [
      { px: 0, py: 0 },
      { px: W - patchW, py: 0 },
      { px: 0, py: H - patchH },
    ];
    patches.forEach(({ px, py }) => {
      for (let y = py; y < py + patchH && y < H; y++) {
        for (let x = px; x < px + patchW && x < W; x++) {
          const nx = (x - px) / patchW;
          const ny = (y - py) / patchH;
          const val = Math.sin(nx * 12 + t) * Math.cos(ny * 10 - t * 0.7);
          const i = (y * W + x) * 4;
          data[i] = clamp(val > 0 ? 200 + Math.round(55 * Math.abs(val)) : 10);
          data[i + 1] = clamp(20 + Math.round(15 * Math.sin(nx * 8 + t)));
          data[i + 2] = clamp(
            val < 0 ? 180 + Math.round(75 * Math.abs(val)) : 15,
          );
        }
      }
    });
  } else {
    // Gaussian Noise: Box-Muller transform
    // Z = sqrt(-2 * ln(U1)) * cos(2π * U2)
    const sigma = intensity * 80;
    for (let i = 0; i < data.length; i += 4) {
      const u1 = Math.random() + 1e-9;
      const u2 = Math.random();
      const gauss = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2);
      const n = Math.round(gauss * sigma);
      data[i] = clamp(data[i] + n);
      data[i + 1] = clamp(data[i + 1] + Math.round(gauss * sigma * 0.95));
      data[i + 2] = clamp(data[i + 2] + Math.round(gauss * sigma * 1.05));
    }
  }

  ctx.putImageData(imageData, 0, 0);
}

function clamp(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}

// ─────────────────────────────────────────────────────────────────────────────
export default function App() {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const modelRef = useRef(null);
  const animFrameRef = useRef(null);
  const lastDetectRef = useRef(0);
  const fpsRef = useRef({ frames: 0, lastTime: performance.now() });

  // ── BUG FIX #1: Attack holatlari uchun REF yaratish ──────────────────────
  // useCallback ichidagi detection loop bir marta yaratiladi ([] dependency).
  // Hujum qiymatlari ref'dan o'qiladi → stale closure muammosi yo'q bo'ladi.
  const attackActiveRef = useRef(false);
  const intensityRef = useRef(0.45);
  const modeRef = useRef('fgsm');

  // UI render uchun oddiy state'lar
  // UI render uchun oddiy state'lar
  const [modelLoaded, setModelLoaded] = useState(false);
  const [selectedBase, setSelectedBase] = useState('mobilenet_v2'); // YANGI STATE
  const [cameraActive, setCameraActive] = useState(false);
  // ... qolgan state'lar o'zgarishsiz qoladi
  const [detections, setDetections] = useState([]);
  const [attackActive, _setAttackActive] = useState(false);
  const [attackMode, _setAttackMode] = useState('fgsm');
  const [intensity, _setIntensity] = useState(0.45);
  const [metrics, setMetrics] = useState({
    fps: 0,
    avgConfidence: 0,
    count: 0,
  });

  // Ref + state'ni bir vaqtda yangilaydigan yordamchilar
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

  // ── 1. Model yuklash (YANGILANGAN) ────────────────────────────────────────
  useEffect(() => {
    let isMounted = true;

    const loadSelectedModel = async () => {
      setModelLoaded(false); // Yangi model yuklanayotganda UI da loading ko'rsatish
      try {
        // Eski modelni xotiradan tozalash (Memory leak oldini olish uchun)
        if (modelRef.current) {
          // tf.dispose(modelRef.current); // Agar xotira to'lib ketsa tfjs da shunday tozalanadi
        }

        console.log(`Yuklanmoqda: ${selectedBase}...`);
        const model = await cocoSsd.load({ base: selectedBase });

        if (isMounted) {
          modelRef.current = model;
          setModelLoaded(true);
          console.log(`${selectedBase} muvaffaqiyatli yuklandi!`);
        }
      } catch (err) {
        console.error('Model yuklashda xato:', err);
      }
    };

    loadSelectedModel();

    return () => {
      isMounted = false;
      if (animFrameRef.current) cancelAnimationFrame(animFrameRef.current);
    };
  }, [selectedBase]); // selectedBase o'zgarganda qayta ishga tushadi

  // ── 2. Kamera toggle ──────────────────────────────────────────────────────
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
        alert('Kamera ruxsati berilmadi!');
      }
    }
  };

  // ── 3. Detection Loop — barcha bug fix'lar shu yerda ─────────────────────
  const startDetectionLoop = useCallback(() => {
    const detect = async (timestamp) => {
      animFrameRef.current = requestAnimationFrame(detect);

      // BUG FIX #3: updateMetrics → to'g'ridan-to'g'ri FPS hisoblash
      const fps_c = fpsRef.current;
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

      // Offscreen canvas: MODEL ko'radigan "zaharlangan" tasvir
      const offscreen = document.createElement('canvas');
      offscreen.width = 640;
      offscreen.height = 480;
      const offCtx = offscreen.getContext('2d');
      offCtx.drawImage(video, 0, 0, 640, 480);

      // BUG FIX #1 + #2: ref'dan o'qish → doimo yangi qiymat
      if (attackActiveRef.current) {
        applyNoiseToBuffer(
          offCtx,
          intensityRef.current,
          modeRef.current,
          timestamp,
        );
      }

      // Modelga zaharlangan canvas beriladi
      const predictions = await modelRef.current.detect(offscreen);

      // BUG FIX #4: drawBoxes(ctx, predictions) — tutarlı imzo
      const displayCtx = canvasRef.current?.getContext('2d');
      if (displayCtx) drawBoxes(displayCtx, predictions);

      setDetections(predictions);

      // BUG FIX #3: updateMetrics → inlayn
      const avg = predictions.length
        ? predictions.reduce((s, p) => s + p.score, 0) / predictions.length
        : 0;
      setMetrics((m) => ({
        ...m,
        avgConfidence: parseFloat((avg * 100).toFixed(1)),
        count: predictions.length,
      }));
    };

    animFrameRef.current = requestAnimationFrame(detect);
  }, []); // ← Bo'sh dep array: loop bir marta, ref'lar orqali yangilanadi

  // BUG FIX #4: barcha joylarda bir xil imzo: drawBoxes(ctx, predictions)
  const drawBoxes = (ctx, predictions) => {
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
  };

  // ── Render ────────────────────────────────────────────────────────────────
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
        {/* ── Chap: Kamera ─────────────────────────────────────────────────── */}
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
            {/* Layer 1 — Video oqimi */}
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

            {/* Layer 2 — Vizual hujum effekti (foydalanuvchi uchun) */}
            {attackActive && (
              <AdversarialLayer intensity={intensity} mode={attackMode} />
            )}

            {/* Layer 3 — Bounding box canvas (model natijasi) */}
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
                  {modelLoaded
                    ? 'Tizimni ishga tushiring'
                    : 'Model yuklanmoqda...'}
                </span>
              </div>
            )}
          </div>

          {/* Kontrollar */}
          <div
            style={{
              marginTop: '20px',
              display: 'flex',
              gap: '15px',
              alignItems: 'flex-end',
              flexWrap: 'wrap',
            }}
          >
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

            <div
              style={{
                flex: 1,
                minWidth: '250px',
                background: 'var(--surface)',
                padding: '15px',
                borderRadius: '8px',
                border: '1px solid var(--border)',
              }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  marginBottom: '10px',
                }}
              >
                <label style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                  HUJUM REJIMI
                </label>
                <select
                  value={attackMode}
                  onChange={(e) => setAttackMode(e.target.value)}
                  disabled={attackActive}
                  style={{
                    background: 'var(--bg)',
                    color: '#fff',
                    border: '1px solid var(--border)',
                    borderRadius: '4px',
                  }}
                >
                  <option value='fgsm'>FGSM Gradient</option>
                  <option value='patch'>Adv Patch</option>
                  <option value='noise'>Gaussian Noise</option>
                </select>
              </div>
              <input
                type='range'
                min='0.1'
                max='1'
                step='0.05'
                value={intensity}
                onChange={(e) => setIntensity(parseFloat(e.target.value))}
                style={{ width: '100%', accentColor: 'var(--danger)' }}
              />
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  fontSize: '10px',
                  marginTop: '5px',
                }}
              >
                <span>PAST INTENSIVLIK</span>
                <span style={{ color: 'var(--danger)' }}>
                  KRITIK: {(intensity * 100).toFixed(0)}%
                </span>
              </div>
            </div>

            <button
              onClick={() => setAttackActive(!attackActive)}
              disabled={!cameraActive}
              style={{
                padding: '15px 30px',
                borderRadius: '8px',
                border: `2px solid ${attackActive ? 'var(--danger)' : 'var(--border)'}`,
                background: attackActive ? 'transparent' : 'var(--surface2)',
                color: attackActive ? 'var(--danger)' : '#fff',
                fontWeight: 'bold',
                cursor: 'pointer',
              }}
            >
              {attackActive ? "⬛ HUJUMNI TO'XTATISH" : '⚡ HUJUMNI BOSHLASH'}
            </button>
          </div>
          {/* Model tanlash menyusi */}
          <div
            style={{
              flex: 1,
              minWidth: '250px',
              background: 'var(--surface)',
              padding: '15px',
              borderRadius: '8px',
              border: '1px solid var(--border)',
              marginBottom: '10px',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                marginBottom: '10px',
              }}
            >
              <label style={{ fontSize: '12px', color: 'var(--text-dim)' }}>
                AI MODEL ARXITEKTURASI
              </label>
              <span
                style={{
                  fontSize: '10px',
                  color: modelLoaded ? '#00ff88' : 'var(--danger)',
                }}
              >
                {modelLoaded ? '✅ YUKLANDI' : '⏳ YUKLANMOQDA...'}
              </span>
            </div>
            <select
              value={selectedBase}
              onChange={(e) => setSelectedBase(e.target.value)}
              disabled={!modelLoaded || cameraActive} // Kamera yoniq payti modelni almashtirib bo'lmaydi
              style={{
                width: '100%',
                padding: '8px',
                background: 'var(--bg)',
                color: '#fff',
                border: '1px solid var(--border)',
                borderRadius: '4px',
                cursor:
                  modelLoaded && !cameraActive ? 'pointer' : 'not-allowed',
              }}
            >
              <option value='mobilenet_v2'>MobileNet V2 (Balanslangan)</option>
              <option value='mobilenet_v1'>MobileNet V1 (Og'irroq)</option>
              <option value='lite_mobilenet_v2'>
                Lite MobileNet V2 (Siqilgan - Kuchsiz)
              </option>
            </select>
            <div
              style={{
                fontSize: '11px',
                color: 'var(--text-dim)',
                marginTop: '8px',
              }}
            >
              * Modelni almashtirish uchun kamerani to'xtating
            </div>
          </div>
        </section>

        {/* ── O'ng: Dashboard ───────────────────────────────────────────────── */}
        <section>
          <Dashboard
            metrics={metrics}
            attackActive={attackActive}
            detections={detections}
          />
        </section>
      </div>
    </div>
  );
}
