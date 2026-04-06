import React from 'react';

export default function ModelSelector({
  selectedBase,
  setSelectedBase,
  modelLoaded,
  cameraActive,
}) {
  return (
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
          cursor: modelLoaded && !cameraActive ? 'pointer' : 'not-allowed',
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
  );
}
