import React from 'react';

export default function StatusBar({ modelLoaded, cameraActive, fps }) {
  return (
    <div className='status-bar'>
      <StatusItem
        label='TF.js Model'
        value={modelLoaded ? 'TAYYOR' : 'YUKLANMOQDA...'}
        color={modelLoaded ? 'var(--accent2)' : 'var(--warn)'}
        pulse={!modelLoaded}
      />
      <StatusItem
        label='Kamera'
        value={cameraActive ? 'FAOL' : "O'CHIQ"}
        color={cameraActive ? 'var(--accent2)' : 'var(--text-dim)'}
      />
      <StatusItem
        label='FPS'
        value={fps > 0 ? fps : '—'}
        color={
          fps > 20
            ? 'var(--accent2)'
            : fps > 10
              ? 'var(--warn)'
              : 'var(--text-dim)'
        }
      />
      <div className='status-info'>
        <span>COCO-SSD (MobileNetV2)</span>
      </div>
    </div>
  );
}

function StatusItem({ label, value, color, pulse }) {
  return (
    <div
      className='status-item'
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: '8px',
        fontSize: '12px',
      }}
    >
      <div
        className={`dot ${pulse ? 'pulse' : ''}`}
        style={{
          width: '8px',
          height: '8px',
          borderRadius: '50%',
          background: color,
        }}
      />
      <span style={{ color: 'var(--text-dim)' }}>{label}:</span>
      <span style={{ color: color, fontWeight: 'bold' }}>{value}</span>
    </div>
  );
}
