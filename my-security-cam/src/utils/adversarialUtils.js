// ─────────────────────────────────────────────────────────────────────────────
// BUG FIX #2: applyNoiseToBuffer — offscreen canvas piksellariga
// to'g'ridan-to'g'ri shovqin qo'shadi. Model aynan shu "zaharlangan"
// tasvirni ko'radi — foydalanuvchi emas.
// ─────────────────────────────────────────────────────────────────────────────
export function applyNoiseToBuffer(ctx, intensity, mode, timestamp) {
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
  } else if (mode === 'pgd') {
    // PGD: Projected Gradient Descent - iterative FGSM with clipping
    const alpha = 0.01 * intensity;
    const blockSize = 4;
    const iterations = 5;
    for (let iter = 0; iter < iterations; iter++) {
      for (let y = 0; y < H; y += blockSize) {
        for (let x = 0; x < W; x += blockSize) {
          const gx = Math.sign(
            Math.sin(x * 0.05 + t + iter * 0.1) +
              Math.cos(y * 0.08 - t + iter * 0.1),
          );
          const gy = Math.sign(
            Math.cos(x * 0.07 - t + iter * 0.1) +
              Math.sin(y * 0.04 + t + iter * 0.1),
          );
          const dR = Math.round(gx * alpha);
          const dG = Math.round(gy * alpha);
          const dB = Math.round((gx + gy) * 0.5 * alpha);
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
    }
  } else if (mode === 'cw') {
    // CW: Carlini-Wagner - minimize perturbation with tanh
    const c = intensity * 10;
    for (let i = 0; i < data.length; i += 4) {
      const x = (i / 4) % W;
      const y = Math.floor(i / 4 / W);
      const perturbation = Math.tanh(
        c * Math.sin(x * 0.1 + t) * Math.cos(y * 0.1 - t),
      );
      const delta = Math.round(perturbation * 50 * intensity);
      data[i] = clamp(data[i] + delta);
      data[i + 1] = clamp(data[i + 1] + delta);
      data[i + 2] = clamp(data[i + 2] + delta);
    }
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

export function clamp(v) {
  return Math.max(0, Math.min(255, Math.round(v)));
}
