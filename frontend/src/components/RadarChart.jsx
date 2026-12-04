import React from 'react';

/**
 * Responsive SVG Spider / Radar Chart for 8 Physical Dimensions.
 * Pure SVG implementation — 100% reliable with zero external dependencies.
 */
export default function RadarChart({ scores = {}, size = 420 }) {
  const dimensions = [
    { key: 'speed', label: 'Speed', unit: 's' },
    { key: 'explosive_power', label: 'Power', unit: 'cm' },
    { key: 'agility', label: 'Agility', unit: 's' },
    { key: 'reaction_time', label: 'Reaction', unit: 'ms' },
    { key: 'flexibility', label: 'Flexibility', unit: 'cm' },
    { key: 'endurance', label: 'Endurance', unit: 'm' },
    { key: 'balance', label: 'Balance', unit: 's' },
    { key: 'coordination', label: 'Coordination', unit: 'reps' },
  ];

  const center = size / 2;
  const radius = (size / 2) - 55;
  const numAxes = dimensions.length;
  const angleStep = (2 * Math.PI) / numAxes;

  // Grid levels (20%, 40%, 60%, 80%, 100%)
  const gridLevels = [0.25, 0.50, 0.75, 1.0];

  // Helper to calculate X, Y for a given angle and radius
  const getCoordinates = (angle, dist) => {
    return {
      x: center + (dist * Math.sin(angle)),
      y: center - (dist * Math.cos(angle))
    };
  };

  // Generate radar polygon points
  const points = dimensions.map((dim, i) => {
    const score = Math.max(5, Math.min(100, scores[dim.key] || 50));
    const normalizedDist = (score / 100) * radius;
    const angle = i * angleStep;
    return getCoordinates(angle, normalizedDist);
  });

  const polygonPath = points.map(p => `${p.x},${p.y}`).join(' ');

  return (
    <div className="flex flex-col items-center justify-center p-2">
      <svg width={size} height={size} className="overflow-visible select-none max-w-full h-auto">
        <defs>
          {/* Glowing gradient for polygon fill */}
          <linearGradient id="radarGradient" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#06B6D4" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#10B981" stopOpacity="0.20" />
          </linearGradient>
          <filter id="radarGlow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feComposite in="SourceGraphic" in2="blur" operator="over" />
          </filter>
        </defs>

        {/* Concentric grid rings */}
        {gridLevels.map((level, idx) => {
          const ringPoints = dimensions.map((_, i) => {
            const angle = i * angleStep;
            const coord = getCoordinates(angle, radius * level);
            return `${coord.x},${coord.y}`;
          }).join(' ');

          return (
            <g key={idx}>
              <polygon
                points={ringPoints}
                fill="none"
                stroke="#1E293B"
                strokeWidth={level === 1.0 ? "1.5" : "1"}
                strokeDasharray={level === 1.0 ? "none" : "3,3"}
              />
              {/* Level percentage label on the top axis */}
              <text
                x={center + 6}
                y={center - (radius * level) + 4}
                fill="#475569"
                fontSize="10"
                fontFamily="monospace"
              >
                {Math.round(level * 100)}
              </text>
            </g>
          );
        })}

        {/* Axis spokes */}
        {dimensions.map((dim, i) => {
          const angle = i * angleStep;
          const outerCoord = getCoordinates(angle, radius);
          const labelCoord = getCoordinates(angle, radius + 28);
          const score = scores[dim.key] || 0;

          return (
            <g key={dim.key}>
              <line
                x1={center}
                y1={center}
                x2={outerCoord.x}
                y2={outerCoord.y}
                stroke="#1E293B"
                strokeWidth="1"
              />
              {/* Axis Label */}
              <text
                x={labelCoord.x}
                y={labelCoord.y}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#94A3B8"
                fontSize="11"
                fontWeight="600"
                className="transition-colors hover:fill-cyan-400"
              >
                {dim.label}
              </text>
              {/* Value indicator badge */}
              <text
                x={labelCoord.x}
                y={labelCoord.y + 13}
                textAnchor="middle"
                dominantBaseline="central"
                fill="#06B6D4"
                fontSize="11"
                fontWeight="700"
                fontFamily="monospace"
              >
                {score}
              </text>
            </g>
          );
        })}

        {/* The Athlete's Score Polygon */}
        <polygon
          points={polygonPath}
          fill="url(#radarGradient)"
          stroke="#06B6D4"
          strokeWidth="2.5"
          filter="url(#radarGlow)"
        />

        {/* Data points */}
        {points.map((pt, idx) => (
          <circle
            key={idx}
            cx={pt.x}
            cy={pt.y}
            r="4.5"
            fill="#10B981"
            stroke="#0A0E17"
            strokeWidth="2"
            className="transition-transform hover:scale-150"
          />
        ))}

        {/* Center Bullseye */}
        <circle cx={center} cy={center} r="3" fill="#06B6D4" />
      </svg>
    </div>
  );
}
