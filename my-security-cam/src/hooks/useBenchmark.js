import { useState, useRef } from 'react';

export function useBenchmark(
  cameraActive,
  modelRef,
  setAttackActive,
  setAttackMode,
  setIntensity,
) {
  const [benchmarkResults, setBenchmarkResults] = useState(null);
  const benchmarkDataRef = useRef({ modes: [], confidences: [] });

  const runBenchmark = async () => {
    if (!cameraActive || !modelRef.current) return;

    setBenchmarkResults(null);
    benchmarkDataRef.current = { modes: [], confidences: [] };
    setAttackActive(true);
    setIntensity(0.5);

    const modes = ['fgsm', 'patch', 'noise', 'pgd', 'cw'];
    let modeIndex = 0;

    const interval = setInterval(() => {
      setAttackMode(modes[modeIndex]);
      benchmarkDataRef.current.modes.push(modes[modeIndex]);
      modeIndex = (modeIndex + 1) % modes.length;
    }, 2000);

    setTimeout(() => {
      clearInterval(interval);
      setAttackActive(false);
      // Calculate results
      const results = {};
      modes.forEach((mode) => {
        const indices = benchmarkDataRef.current.modes
          .map((m, i) => (m === mode ? i : -1))
          .filter((i) => i !== -1);
        const confs = indices
          .map((i) => benchmarkDataRef.current.confidences[i])
          .filter((c) => c !== undefined);
        results[mode] = confs.length
          ? confs.reduce((a, b) => a + b, 0) / confs.length
          : 0;
      });
      setBenchmarkResults(results);
    }, 10000); // 10 seconds
  };

  const collectConfidence = (avg) => {
    if (benchmarkDataRef.current) {
      benchmarkDataRef.current.confidences.push(avg);
    }
  };

  return { runBenchmark, benchmarkResults, collectConfidence };
}
