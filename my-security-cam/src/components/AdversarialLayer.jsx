import React, { useEffect, useRef } from 'react';

const FRAME_INTERVAL_MS = 80;

export default function AdversarialLayer({ intensity, mode }) {
  const canvasRef = useRef(null);
  const animRef = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    let lastFrame = 0;
    const loop = (ts) => {
      animRef.current = requestAnimationFrame(loop);
      if (ts - lastFrame < FRAME_INTERVAL_MS) return;
      lastFrame = ts;

      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, canvas.width, canvas.height);

      // Hujum turlari mantiqi
      if (mode === 'fgsm')
        renderFGSM(ctx, canvas.width, canvas.height, intensity, ts);
      else if (mode === 'patch')
        renderPatch(ctx, canvas.width, canvas.height, intensity, ts);
      else renderNoise(ctx, canvas.width, canvas.height, intensity);
    };

    animRef.current = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(animRef.current);
  }, [intensity, mode]);

  return (
    <canvas
      ref={canvasRef}
      width='640'
      height='480'
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
        pointerEvents: 'none',
        zIndex: 3,
        mixBlendMode: mode === 'patch' ? 'normal' : 'overlay',
        opacity: mode === 'patch' ? 1 : intensity * 0.8 + 0.2,
      }}
    />
  );
}

// 1. FGSM (Gradient Shovqin) simulyatsiyasi
function renderFGSM(ctx, W, H, intensity, ts) {
  const blockSize = 5;
  const t = ts / 1000;
  for (let y = 0; y < H; y += blockSize) {
    for (let x = 0; x < W; x += blockSize) {
      const val = Math.sin(x * 0.05 + t) * Math.cos(y * 0.05 - t);
      ctx.fillStyle =
        val > 0
          ? `rgba(255,0,100,${intensity * 0.5})`
          : `rgba(0,255,150,${intensity * 0.5})`;
      ctx.fillRect(x, y, blockSize, blockSize);
    }
  }
}

// 2. Adversarial Patch (Maxsus nuqtalar)
function renderPatch(ctx, W, H, intensity, ts) {
  const size = 120 * intensity;
  const t = ts / 500;
  ctx.save();
  ctx.translate(W / 2, H / 2);
  ctx.rotate(t);
  // Markaziy chalg'ituvchi "patch"
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#ff0055' : '#00ff88';
    ctx.fillRect(-size / 2 + i * (size / 8), -size / 2, size / 8, size);
  }
  ctx.restore();
}

// 3. Oddiy Gaussian Noise
function renderNoise(ctx, W, H, intensity) {
  const id = ctx.createImageData(W, H);
  for (let i = 0; i < id.data.length; i += 4) {
    const n = (Math.random() - 0.5) * intensity * 255;
    id.data[i] = 128 + n;
    id.data[i + 1] = 128 + n;
    id.data[i + 2] = 128 + n;
    id.data[i + 3] = 100 * intensity;
  }
  ctx.putImageData(id, 0, 0);
}
