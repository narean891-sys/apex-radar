import React from 'react';

export default function SportRecommendationCard({ rank, sport }) {
  const isTopMatch = rank === 1;

  let tierBadgeColor = 'text-slate-300 bg-slate-800 border-slate-700';
  if (sport.match_score >= 80) {
    tierBadgeColor = 'text-emerald-300 bg-emerald-500/10 border-emerald-500/30';
  } else if (sport.match_score >= 65) {
    tierBadgeColor = 'text-cyan-300 bg-cyan-500/10 border-cyan-500/30';
  }

  return (
    <div className={`p-6 rounded-xl bg-radar-card border transition relative ${
      isTopMatch 
        ? 'border-cyan-500/50 shadow-xl shadow-cyan-950/30 bg-gradient-to-br from-radar-card to-slate-900' 
        : 'border-radar-cardBorder hover:border-slate-700'
    }`}>
      {/* Header */}
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-center space-x-3">
          <div className={`w-8 h-8 rounded-lg flex items-center justify-center font-mono font-bold text-sm ${
            isTopMatch ? 'bg-cyan-500 text-slate-950 glow-cyan' : 'bg-slate-800 text-slate-300 border border-slate-700'
          }`}>
            #{rank}
          </div>
          <div>
            <span className="text-[11px] font-mono text-cyan-400 uppercase tracking-wider">{sport.category}</span>
            <h4 className="text-xl font-bold text-white">{sport.name}</h4>
          </div>
        </div>

        <div className="text-right">
          <div className="text-2xl font-black font-mono text-cyan-400">
            {sport.match_score}%
          </div>
          <span className={`inline-block text-[10px] font-semibold uppercase px-2 py-0.5 rounded border ${tierBadgeColor}`}>
            {sport.tier}
          </span>
        </div>
      </div>

      {/* Description */}
      <p className="text-xs text-slate-400 mt-3 leading-relaxed">
        {sport.description}
      </p>

      {/* Matched Primary Attributes */}
      <div className="mt-4 pt-3 border-t border-slate-800 space-y-2">
        <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-300">
          Key Biomechanical Drivers
        </div>
        <div className="flex flex-wrap gap-2">
          {sport.primary_skills?.map((skill, i) => (
            <span key={i} className="text-xs font-mono px-2.5 py-1 rounded bg-slate-800/80 border border-slate-700 text-slate-200">
              {skill.attribute}: <strong className="text-cyan-400">{skill.score}</strong>
            </span>
          ))}
        </div>
      </div>

      {/* Rationale */}
      <div className="mt-4 p-3 rounded-lg bg-slate-900/80 border border-slate-800/80 text-xs text-slate-300 leading-relaxed font-sans">
        <strong className="text-cyan-400 block mb-0.5 font-mono text-[10px] uppercase tracking-wider">Profiling Rationale:</strong>
        {sport.rationale}
      </div>
    </div>
  );
}
