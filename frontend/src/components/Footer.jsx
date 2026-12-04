import React from 'react';

export default function Footer({ setView }) {
  return (
    <footer className="border-t border-radar-cardBorder bg-radar-card/60 mt-16 py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
          {/* Brand & Tagline */}
          <div className="md:col-span-2 space-y-3">
            <div className="flex items-center space-x-2">
              <span className="text-xl font-black tracking-wider text-white">APEX <span className="text-cyan-400">RADAR</span></span>
            </div>
            <p className="text-sm font-semibold italic text-cyan-300 font-mono">
              "Talent is everywhere. Opportunities aren't."
            </p>
            <p className="text-xs text-slate-400 leading-relaxed max-w-md">
              AI-assisted physical talent identification platform focusing solely on measurable physical abilities and individual sports pathways.
            </p>
            <div className="text-[11px] font-mono text-slate-500 pt-1">
              Test ➔ Measure ➔ Score ➔ Analyze ➔ Discover Potential
            </div>
          </div>

          {/* Quick Navigation */}
          <div className="space-y-2">
            <h5 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">Platform</h5>
            <ul className="space-y-1.5 text-xs text-slate-400">
              <li>
                <button onClick={() => setView('landing')} className="hover:text-cyan-400 transition">Home & Overview</button>
              </li>
              <li>
                <button onClick={() => setView('abilities')} className="hover:text-cyan-400 transition">8 Measurable Abilities</button>
              </li>
              <li>
                <button onClick={() => setView('assessment')} className="hover:text-cyan-400 transition">Physical Assessment</button>
              </li>
              <li>
                <button onClick={() => setView('dashboard')} className="hover:text-cyan-400 transition">Athlete Dashboard</button>
              </li>
            </ul>
          </div>

          {/* Scientific Disclaimer */}
          <div className="space-y-2">
            <h5 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">Ethics & Disclaimer</h5>
            <p className="text-[11px] text-slate-500 leading-relaxed">
              All scores are platform-generated biometric indicators normalized from standardized athletic field tests. We do not assess psychology, mentality, or game IQ, nor do we guarantee competitive sports outcomes.
            </p>
          </div>
        </div>

        <div className="pt-8 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between text-xs text-slate-500">
          <div>
            &copy; {new Date().getFullYear()} Apex Radar. All rights reserved.
          </div>
          <div className="mt-2 sm:mt-0 font-mono text-[10px]">
            Production Ready • MongoDB Atlas • Render • Vercel
          </div>
        </div>
      </div>
    </footer>
  );
}
