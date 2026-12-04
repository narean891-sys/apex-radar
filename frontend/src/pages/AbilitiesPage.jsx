import React from 'react';

export default function AbilitiesPage({ setView, user }) {
  const abilities = [
    {
      name: 'Speed',
      test: '30m Sprint',
      unit: 'seconds (s)',
      category: 'Anaerobic Acceleration',
      measures: 'Maximal linear acceleration and peak velocity from a stationary start.',
      scoringLogic: 'Lower time yields higher score (Elite: ~3.7s, Solid: ~4.3s, Average: ~4.9s).',
      sportsImpact: 'Essential for Track Sprinting (100m, 200m), Long Jump run-ups, and transition court bursts.'
    },
    {
      name: 'Explosive Power',
      test: 'Standing Broad Jump',
      unit: 'centimeters (cm)',
      category: 'Horizontal Force Impulse',
      measures: 'Lower-body horizontal force generation and rapid triple-extension.',
      scoringLogic: 'Greater distance yields higher score (Elite: 290+ cm, Solid: ~240 cm, Average: ~195 cm).',
      sportsImpact: 'Directly influences take-off velocity in horizontal jumps, gymnastic tumbling, and velodrome standing starts.'
    },
    {
      name: 'Agility',
      test: 'Shuttle Run / T-Test',
      unit: 'seconds (s)',
      category: 'Multi-Planar Deceleration',
      measures: 'Rapid deceleration, directional changes, and dynamic re-acceleration.',
      scoringLogic: 'Lower time yields higher score (Elite: ~4.2s, Solid: ~5.0s, Average: ~5.8s).',
      sportsImpact: 'Prime physical asset in Singles Badminton, Tennis baseline coverage, and Table Tennis perimeter recovery.'
    },
    {
      name: 'Reaction Time',
      test: 'Sensory Reaction Test',
      unit: 'milliseconds (ms)',
      category: 'Neuromuscular Latency',
      measures: 'Afferent neural latency from visual/auditory stimulus to muscle motor activation.',
      scoringLogic: 'Lower milliseconds yield higher score (Elite: ~160ms, Solid: ~220ms, Average: ~290ms).',
      sportsImpact: 'Crucial for Table Tennis shot anticipation, Sprint block starts, and Badminton defensive reflex returns.'
    },
    {
      name: 'Flexibility',
      test: 'Sit-and-Reach',
      unit: 'centimeters (cm)',
      category: 'Kinetic Chain Mobility',
      measures: 'Posterior chain compliance, hamstring range of motion, and lumbar elasticity.',
      scoringLogic: 'Higher reach distance yields higher score (Elite: 32+ cm, Solid: ~20 cm, Average: ~8 cm).',
      sportsImpact: 'Critical for Artistic Gymnastics lines, Swimming hydrodynamic streamline, and athletic injury mitigation.'
    },
    {
      name: 'Endurance',
      test: 'Timed Standard Run',
      unit: 'meters (m)',
      category: 'Cardiovascular Stamina',
      measures: 'Aerobic energy pathway efficiency, muscular lactate buffering, and continuous power output.',
      scoringLogic: 'Greater distance in fixed test yields higher score (Elite: 3400+ m, Solid: ~2700 m, Average: ~2100 m).',
      sportsImpact: 'Foundational determinant in Middle/Long Distance Running (800m–5000m), Road Cycling, and distance swimming.'
    },
    {
      name: 'Balance',
      test: 'Single-Leg Balance (Stork)',
      unit: 'seconds (s)',
      category: 'Vestibular Equilibrium',
      measures: 'Static equilibrium control, vestibular integration, and foot/ankle proprioceptive stabilization.',
      scoringLogic: 'Longer duration yields higher score (Elite: 60+ s, Solid: ~42 s, Average: ~25 s).',
      sportsImpact: 'Core foundation for Gymnastics balance beam, high-speed road cycling cornering, and running gait stability.'
    },
    {
      name: 'Coordination',
      test: 'Standard Repetition Drill',
      unit: 'repetitions',
      category: 'Sensorimotor Dexterity',
      measures: 'Complex multi-limb rhythm, spatial awareness, and repetitive neuromuscular timing.',
      scoringLogic: 'Higher repetition count yields higher score (Elite: 45+ reps, Solid: ~34 reps, Average: ~22 reps).',
      sportsImpact: 'Key driver in Table Tennis paddle control, Swimming stroke timing, and multi-skill athletic versatility.'
    }
  ];

  return (
    <div className="space-y-12">
      <div className="text-center max-w-2xl mx-auto space-y-3">
        <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Scientific Standard</span>
        <h2 className="text-3xl sm:text-4xl font-black text-white">The 8 Measurable Physical Dimensions</h2>
        <p className="text-sm text-slate-400 leading-relaxed">
          Apex Radar evaluates athletic aptitude strictly through objective physical assessments. We do not assess personality, motivation, or psychological attributes.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {abilities.map((ability, idx) => (
          <div key={idx} className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder hover:border-cyan-500/40 transition space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-mono text-cyan-400 uppercase tracking-wider block">{ability.category}</span>
                <h3 className="text-xl font-bold text-white mt-0.5">{ability.name}</h3>
              </div>
              <span className="text-xs font-mono px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300">
                Unit: {ability.unit}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              <strong className="text-white">Protocol:</strong> {ability.test} — {ability.measures}
            </p>

            <div className="space-y-2 pt-2 border-t border-slate-800 text-xs">
              <div className="text-slate-400">
                <span className="font-semibold text-slate-300">Normalization Rules:</span> {ability.scoringLogic}
              </div>
              <div className="text-slate-400">
                <span className="font-semibold text-cyan-400">Sports Correlation:</span> {ability.sportsImpact}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="p-8 rounded-2xl bg-gradient-to-r from-slate-900 via-radar-card to-slate-900 border border-radar-cardBorder text-center space-y-4">
        <h3 className="text-xl font-bold text-white">Ready to measure your baseline?</h3>
        <p className="text-xs text-slate-400 max-w-md mx-auto">
          Take the standardized assessment to convert your metrics into normalized scores and discover matching individual sports.
        </p>
        <button
          onClick={() => setView(user ? 'assessment' : 'register')}
          className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-6 py-3 rounded-lg shadow-md transition"
        >
          Begin Physical Assessment
        </button>
      </div>
    </div>
  );
}
