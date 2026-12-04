import React from 'react';
import RadarChart from '../components/RadarChart';

export default function LandingPage({ setView, user }) {
  // Sample athlete profile data for live preview
  const sampleScores = {
    speed: 88,
    explosive_power: 92,
    agility: 78,
    reaction_time: 84,
    flexibility: 68,
    endurance: 81,
    balance: 75,
    coordination: 82
  };

  const abilities = [
    {
      name: 'Speed',
      test: '30m Sprint',
      desc: 'Maximal linear acceleration and peak velocity from a stationary start.',
      icon: '⚡'
    },
    {
      name: 'Explosive Power',
      test: 'Standing Broad Jump',
      desc: 'Horizontal force generation and triple-extension ground propulsion.',
      icon: '💥'
    },
    {
      name: 'Agility',
      test: 'Shuttle Run / T-Test',
      desc: 'Deceleration, lateral re-orientation, and multi-directional speed transition.',
      icon: '🔄'
    },
    {
      name: 'Reaction Time',
      test: 'Reaction Time Test',
      desc: 'Neuromuscular response latency from visual/auditory stimulus to muscle firing.',
      icon: '⏱️'
    },
    {
      name: 'Flexibility',
      test: 'Sit-and-Reach',
      desc: 'Posterior chain mobility, hamstring compliance, and lumbar range of motion.',
      icon: '🧘'
    },
    {
      name: 'Endurance',
      test: 'Timed Endurance Run',
      desc: 'Aerobic efficiency, sustained lactate tolerance, and cardiovascular stamina.',
      icon: '🫁'
    },
    {
      name: 'Balance',
      test: 'Single-Leg Balance',
      desc: 'Vestibular equilibrium and proprioceptive neuromuscular joint stabilization.',
      icon: '⚖️'
    },
    {
      name: 'Coordination',
      test: 'Repetition Drill',
      desc: 'Sensorimotor synchronization, bilateral rhythm, and spatial dexterity.',
      icon: '🎯'
    },
  ];

  return (
    <div className="space-y-24">
      {/* 1. HERO SECTION */}
      <section className="relative overflow-hidden rounded-3xl border border-radar-cardBorder bg-gradient-to-br from-slate-900 via-radar-card to-slate-950 p-8 sm:p-16 shadow-2xl radar-grid">
        <div className="max-w-3xl space-y-6 relative z-10">
          <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-semibold uppercase tracking-wider">
            <span>Apex Radar</span>
            <span>•</span>
            <span>AI Talent Identification</span>
          </div>

          <h1 className="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
            Discover Your <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-emerald-400 to-teal-300">
              Physical Potential
            </span>
          </h1>

          <p className="text-lg sm:text-xl text-slate-300 font-light leading-relaxed max-w-2xl">
            Measure your physical abilities. Understand your strengths. Discover where your potential fits.
          </p>

          <p className="text-base font-semibold italic text-cyan-300 font-mono tracking-tight">
            "Talent is everywhere. Opportunities aren't."
          </p>

          <div className="pt-4 flex flex-wrap gap-4 items-center">
            <button
              onClick={() => setView(user ? 'assessment' : 'register')}
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm sm:text-base px-8 py-4 rounded-xl shadow-xl hover:shadow-cyan-500/30 transition-all duration-300 flex items-center space-x-2.5 glow-cyan"
            >
              <span>Start Assessment</span>
              <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
            </button>

            <button
              onClick={() => {
                const el = document.getElementById('how-it-works');
                el?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700 font-semibold text-sm px-6 py-4 rounded-xl transition"
            >
              How Apex Radar Works
            </button>
          </div>
        </div>

        {/* Decorative radar graphic overlay */}
        <div className="absolute right-0 top-1/2 -translate-y-1/2 w-96 h-96 opacity-10 pointer-events-none hidden lg:block">
          <svg viewBox="0 0 100 100" className="w-full h-full text-cyan-400" fill="none" stroke="currentColor">
            <circle cx="50" cy="50" r="48" strokeWidth="1" />
            <circle cx="50" cy="50" r="32" strokeWidth="1" />
            <circle cx="50" cy="50" r="16" strokeWidth="1" />
            <line x1="50" y1="0" x2="50" y2="100" strokeWidth="1" />
            <line x1="0" y1="50" x2="100" y2="50" strokeWidth="1" />
          </svg>
        </div>
      </section>

      {/* 2. HOW IT WORKS */}
      <section id="how-it-works" className="space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Methodology</span>
          <h2 className="text-3xl sm:text-4xl font-black text-white">How Apex Radar Works</h2>
          <p className="text-sm text-slate-400">
            A pure, objective pipeline focusing strictly on measurable physical abilities for individual sports.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-5 gap-4 text-center">
          {[
            { step: '01', title: 'Test', desc: 'Perform 8 standardized athletic field assessments' },
            { step: '02', title: 'Measure', desc: 'Record objective metrics in seconds, cm, ms, and reps' },
            { step: '03', title: 'Score', desc: 'Convert raw inputs into normalized 0-100 performance scores' },
            { step: '04', title: 'Analyze', desc: 'AI highlights key strengths and physical development areas' },
            { step: '05', title: 'Discover', desc: 'Uncover individual sports aligned with your physical traits' },
          ].map((item, idx) => (
            <div key={idx} className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-3 relative group hover:border-cyan-500/40 transition">
              <span className="text-2xl font-black font-mono text-cyan-500/40 group-hover:text-cyan-400 transition">
                {item.step}
              </span>
              <h3 className="text-lg font-bold text-white">{item.title}</h3>
              <p className="text-xs text-slate-400 leading-relaxed">{item.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* 3. PHYSICAL ABILITIES WE MEASURE */}
      <section className="space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Comprehensive Assessment</span>
          <h2 className="text-3xl sm:text-4xl font-black text-white">Physical Abilities We Measure</h2>
          <p className="text-sm text-slate-400">
            We isolate the 8 fundamental physical attributes that drive performance in individual competitive sports.
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {abilities.map((item, idx) => (
            <div key={idx} className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder hover:border-cyan-500/50 hover:shadow-lg hover:shadow-cyan-950/20 transition-all space-y-3">
              <div className="text-3xl">{item.icon}</div>
              <h3 className="text-lg font-bold text-white">{item.name}</h3>
              <span className="inline-block text-[11px] font-mono text-cyan-400 px-2 py-0.5 rounded bg-cyan-500/10 border border-cyan-500/20">
                {item.test}
              </span>
              <p className="text-xs text-slate-400 leading-relaxed pt-1">
                {item.desc}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 4. ATHLETE PROFILE PREVIEW */}
      <section className="p-8 sm:p-12 rounded-3xl bg-radar-card border border-radar-cardBorder space-y-8">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-5 space-y-4">
            <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Live Visualization</span>
            <h2 className="text-3xl font-black text-white">Interactive Athlete Profile Preview</h2>
            <p className="text-sm text-slate-400 leading-relaxed">
              Upon completing the 8 assessments, athletes receive a multi-dimensional radar profile that clearly visualizes their neuromuscular and cardiovascular fingerprint.
            </p>
            <div className="space-y-2 pt-2 text-xs">
              <div className="flex items-center space-x-2 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                <span>Calibrated 0–100 benchmark scoring curves</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
                <span>Identification of peak explosive power and acceleration</span>
              </div>
              <div className="flex items-center space-x-2 text-slate-300">
                <span className="w-2 h-2 rounded-full bg-purple-400"></span>
                <span>Automated mapping to individual sports and events</span>
              </div>
            </div>

            <div className="pt-4">
              <button
                onClick={() => setView(user ? 'assessment' : 'register')}
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-6 py-3 rounded-lg shadow-md transition"
              >
                Create Your Profile Now
              </button>
            </div>
          </div>

          <div className="lg:col-span-7 flex flex-col items-center justify-center p-4 bg-slate-950/60 rounded-2xl border border-slate-800">
            <div className="w-full flex justify-between items-center mb-2 px-4">
              <span className="text-xs font-mono text-slate-400">Sample Profile: Explosive Track Candidate</span>
              <span className="text-xs font-mono text-cyan-400 font-bold">Overall Score: 81/100</span>
            </div>
            <RadarChart scores={sampleScores} size={380} />
          </div>
        </div>
      </section>

      {/* 5. WHY IT MATTERS */}
      <section className="space-y-8">
        <div className="text-center max-w-2xl mx-auto space-y-3">
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Mission</span>
          <h2 className="text-3xl sm:text-4xl font-black text-white">Why It Matters</h2>
          <p className="text-sm text-slate-400">
            Removing barriers and subjective bias from athletic talent discovery.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="p-8 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-3">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 text-cyan-400 flex items-center justify-center text-xl font-bold font-mono">
              01
            </div>
            <h3 className="text-xl font-bold text-white">Zero Subjectivity</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              Traditional scouting relies on gut feeling and pedigree. Apex Radar uses transparent biometric measurements with clear mathematical scoring.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-3">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 text-emerald-400 flex items-center justify-center text-xl font-bold font-mono">
              02
            </div>
            <h3 className="text-xl font-bold text-white">Cross-Sport Potential</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              An athlete struggling in distance running might possess world-class explosive power suited for track sprinting or horizontal jumps.
            </p>
          </div>

          <div className="p-8 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-3">
            <div className="w-12 h-12 rounded-xl bg-purple-500/10 text-purple-400 flex items-center justify-center text-xl font-bold font-mono">
              03
            </div>
            <h3 className="text-xl font-bold text-white">Democratizing Access</h3>
            <p className="text-sm text-slate-400 leading-relaxed">
              High-end biomechanics labs are expensive. Any athlete with basic measurement tools can now discover their true physical aptitude.
            </p>
          </div>
        </div>
      </section>

      {/* 6. CALL TO ACTION BANNER */}
      <section className="text-center p-12 rounded-3xl bg-gradient-to-r from-cyan-950/40 via-radar-card to-emerald-950/40 border border-cyan-500/30 space-y-6">
        <h2 className="text-3xl sm:text-5xl font-black text-white">
          Ready to Test Your Limits?
        </h2>
        <p className="text-sm sm:text-base text-slate-300 max-w-xl mx-auto font-light">
          Complete the 8 assessments in under 20 minutes and unlock your AI-generated athletic profile.
        </p>
        <div>
          <button
            onClick={() => setView(user ? 'assessment' : 'register')}
            className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-base px-8 py-4 rounded-xl shadow-xl hover:shadow-cyan-500/25 transition glow-cyan"
          >
            Start Assessment
          </button>
        </div>
      </section>
    </div>
  );
}
