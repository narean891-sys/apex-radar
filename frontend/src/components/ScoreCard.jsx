import React from 'react';

export default function ScoreCard({ title, score, rawValue, unit, protocol, isStrength, isDevelopment }) {
  // Score tier
  let tierLabel = 'Developing';
  let tierColor = 'text-slate-400 bg-slate-800/60 border-slate-700';
  let barColor = 'bg-slate-500';

  if (score >= 90) {
    tierLabel = 'Elite Benchmark';
    tierColor = 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
    barColor = 'bg-emerald-400';
  } else if (score >= 80) {
    tierLabel = 'Superior';
    tierColor = 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
    barColor = 'bg-cyan-400';
  } else if (score >= 65) {
    tierLabel = 'Competent';
    tierColor = 'text-blue-400 bg-blue-500/10 border-blue-500/30';
    barColor = 'bg-blue-400';
  } else if (score >= 50) {
    tierLabel = 'Average';
    tierColor = 'text-amber-400 bg-amber-500/10 border-amber-500/30';
    barColor = 'bg-amber-400';
  }

  return (
    <div className={`p-5 rounded-xl bg-radar-card border transition relative overflow-hidden ${
      isStrength 
        ? 'border-cyan-500/40 shadow-lg shadow-cyan-950/20' 
        : isDevelopment 
          ? 'border-amber-500/30' 
          : 'border-radar-cardBorder'
    }`}>
      {/* Top badges */}
      <div className="flex items-center justify-between gap-2 mb-2">
        <span className="text-xs font-mono text-slate-400 uppercase tracking-wider">{protocol}</span>
        <div className="flex items-center space-x-1.5">
          {isStrength && (
            <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
              Key Strength
            </span>
          )}
          {isDevelopment && (
            <span className="text-[10px] font-semibold tracking-wide uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
              Target Growth
            </span>
          )}
          <span className={`text-[10px] font-semibold tracking-wide px-2 py-0.5 rounded border ${tierColor}`}>
            {tierLabel}
          </span>
        </div>
      </div>

      {/* Title & Score */}
      <div className="flex items-baseline justify-between mt-1">
        <h4 className="text-lg font-bold text-white">{title}</h4>
        <div className="flex items-baseline space-x-1">
          <span className="text-3xl font-extrabold font-mono text-cyan-400">{score}</span>
          <span className="text-xs text-slate-500 font-mono">/100</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full bg-slate-800/80 rounded-full h-2 mt-3 overflow-hidden">
        <div 
          className={`h-2 rounded-full transition-all duration-500 ${barColor}`} 
          style={{ width: `${Math.max(5, Math.min(100, score))}%` }}
        />
      </div>

      {/* Raw measurement display */}
      <div className="mt-3 pt-3 border-t border-slate-800/70 flex justify-between text-xs text-slate-400">
        <span>Recorded Measurement:</span>
        <span className="font-mono text-slate-200 font-medium">
          {rawValue !== undefined && rawValue !== null ? `${rawValue} ${unit}` : 'N/A'}
        </span>
      </div>
    </div>
  );
}
