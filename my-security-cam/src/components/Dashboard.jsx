import React from 'react';

export default function Dashboard({
  metrics,
  attackActive,
  detections,
  benchmarkResults,
}) {
  return (
    <div
      className='dashboard-grid'
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))',
        gap: '15px',
        width: '100%',
        marginTop: '20px',
      }}
    >
      <Card
        label="O'rtacha Aniqlik"
        value={`${metrics.avgConfidence}%`}
        color='var(--accent)'
      />
      <Card
        label="Ob'ektlar Soni"
        value={metrics.count}
        color='var(--accent2)'
      />
      <Card
        label="Hujum Ta'siri"
        value={
          attackActive
            ? metrics.avgConfidence < 40
              ? 'YUQORI'
              : "O'RTA"
            : "YO'Q"
        }
        color={attackActive ? 'var(--danger)' : 'var(--text-dim)'}
      />

      <div
        style={{
          gridColumn: '1 / -1',
          background: 'var(--surface)',
          padding: '15px',
          borderRadius: '8px',
          border: '1px solid var(--border)',
        }}
      >
        <h4
          style={{
            margin: '0 0 10px 0',
            fontSize: '12px',
            color: 'var(--text-dim)',
          }}
        >
          ANIQLANGAN RO'YXAT
        </h4>
        {detections.map((d, i) => (
          <div
            key={i}
            style={{
              display: 'flex',
              justifyContent: 'space-between',
              fontSize: '14px',
              marginBottom: '5px',
            }}
          >
            <span>{d.class.toUpperCase()}</span>
            <span style={{ color: 'var(--accent2)' }}>
              {(d.score * 100).toFixed(1)}%
            </span>
          </div>
        ))}
        {detections.length === 0 && (
          <div style={{ color: 'var(--text-dim)' }}>Hech narsa yo'q...</div>
        )}
      </div>

      {benchmarkResults && (
        <div
          style={{
            gridColumn: '1 / -1',
            background: 'var(--surface)',
            padding: '15px',
            borderRadius: '8px',
            border: '1px solid var(--border)',
          }}
        >
          <h4
            style={{
              margin: '0 0 10px 0',
              fontSize: '12px',
              color: 'var(--text-dim)',
            }}
          >
            BENCHMARK NATIJALARI (O'rtacha aniqlik %)
          </h4>
          {Object.entries(benchmarkResults).map(([mode, conf]) => (
            <div
              key={mode}
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: '14px',
                marginBottom: '5px',
              }}
            >
              <span>{mode.toUpperCase()}</span>
              <span style={{ color: 'var(--danger)' }}>
                {(conf * 100).toFixed(1)}%
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function Card({ label, value, color }) {
  return (
    <div
      style={{
        background: 'var(--surface)',
        padding: '15px',
        borderRadius: '8px',
        border: '1px solid var(--border)',
        textAlign: 'center',
      }}
    >
      <div
        style={{
          fontSize: '11px',
          color: 'var(--text-dim)',
          marginBottom: '5px',
        }}
      >
        {label}
      </div>
      <div style={{ fontSize: '24px', fontWeight: 'bold', color }}>{value}</div>
    </div>
  );
}
