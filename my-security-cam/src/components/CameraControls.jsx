import React from 'react';

export default function CameraControls({
  attackMode,
  setAttackMode,
  intensity,
  setIntensity,
  attackActive,
  setAttackActive,
  runBenchmark,
  cameraActive,
}) {
  return (
    <div
      style={{
        marginTop: '20px',
        display: 'flex',
        gap: '15px',
        alignItems: 'flex-end',
        flexWrap: 'wrap',
      }}
    >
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
            <option value='pgd'>PGD Attack</option>
            <option value='cw'>CW Attack</option>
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

      <button
        onClick={runBenchmark}
        disabled={!cameraActive || attackActive}
        style={{
          padding: '15px 30px',
          borderRadius: '8px',
          border: '2px solid var(--accent)',
          background: 'transparent',
          color: 'var(--accent)',
          fontWeight: 'bold',
          cursor: 'pointer',
        }}
      >
        🧪 BENCHMARK
      </button>
    </div>
  );
}
