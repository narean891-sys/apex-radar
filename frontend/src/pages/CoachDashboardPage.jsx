import React, { useState, useEffect } from 'react';
import api from '../services/api';

export default function CoachDashboardPage({ user, setView, onSelectAthleteProfile }) {
  const [activeTab, setActiveTab] = useState('discovery'); // 'discovery' | 'shortlist' | 'connections'
  const [athletes, setAthletes] = useState([]);
  const [shortlistedAthletes, setShortlistedAthletes] = useState([]);
  const [connections, setConnections] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Search
  const [search, setSearch] = useState('');
  const [sportFilter, setSportFilter] = useState('');
  const [sortBy, setSortBy] = useState('overall');
  const [order, setOrder] = useState('desc');
  const [minOverall, setMinOverall] = useState(0);
  const [minSpeed, setMinSpeed] = useState(0);
  const [minPower, setMinPower] = useState(0);
  const [minEndurance, setMinEndurance] = useState(0);
  const [minAgility, setMinAgility] = useState(0);
  const [showAdvancedFilters, setShowAdvancedFilters] = useState(false);

  // Connect Modal State
  const [connectingAthlete, setConnectingAthlete] = useState(null);
  const [inquiryType, setInquiryType] = useState('Trial Invitation');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [contactEmail, setContactEmail] = useState(user?.email || '');
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquirySuccess, setInquirySuccess] = useState(null);

  useEffect(() => {
    loadData();
  }, [search, sportFilter, sortBy, order, minOverall, minSpeed, minPower, minEndurance, minAgility, activeTab]);

  const loadData = async () => {
    setLoading(true);
    setError(null);
    try {
      if (activeTab === 'discovery') {
        const res = await api.getScoutedAthletes({
          search,
          sport: sportFilter,
          sort_by: sortBy,
          order,
          min_overall: minOverall > 0 ? minOverall : undefined,
          min_speed: minSpeed > 0 ? minSpeed : undefined,
          min_power: minPower > 0 ? minPower : undefined,
          min_endurance: minEndurance > 0 ? minEndurance : undefined,
          min_agility: minAgility > 0 ? minAgility : undefined,
        });
        setAthletes(res.athletes || []);
      } else if (activeTab === 'shortlist') {
        const res = await api.getShortlist();
        setShortlistedAthletes(res.shortlist || []);
      } else if (activeTab === 'connections') {
        const res = await api.getCoachConnections();
        setConnections(res.connections || []);
      }
    } catch (err) {
      setError(err.message || 'Failed to load athlete scouting data.');
    } finally {
      setLoading(false);
    }
  };

  const handleToggleShortlist = async (athleteId, e) => {
    e.stopPropagation();
    try {
      const res = await api.toggleShortlist(athleteId);
      // Update local state in discovery list
      setAthletes(prev => prev.map(a => 
        a.athlete_id === athleteId ? { ...a, is_shortlisted: res.is_shortlisted } : a
      ));
      if (activeTab === 'shortlist') {
        setShortlistedAthletes(prev => prev.filter(a => a.athlete_id !== athleteId));
      }
    } catch (err) {
      alert('Error updating shortlist: ' + err.message);
    }
  };

  const handleOpenConnect = (athlete, e) => {
    e.stopPropagation();
    setConnectingAthlete(athlete);
    setInquiryMessage(`Hello ${athlete.name},\n\nWe observed your physical performance profile on Apex Radar and are impressed by your measurable athletic potential. We would like to invite you to discuss potential competitive opportunities with ${user?.organization || 'our athletics program'}.\n\nBest regards,\n${user?.name} (${user?.coach_role || 'Scout'})`);
    setInquirySuccess(null);
  };

  const handleSendConnection = async (e) => {
    e.preventDefault();
    if (!connectingAthlete) return;
    setSendingInquiry(true);
    try {
      await api.connectAthlete(connectingAthlete.athlete_id, {
        inquiry_type: inquiryType,
        message: inquiryMessage,
        contact_email: contactEmail
      });
      setInquirySuccess(`Connection inquiry successfully dispatched to ${connectingAthlete.name}!`);
      setTimeout(() => {
        setConnectingAthlete(null);
        setInquirySuccess(null);
      }, 1800);
    } catch (err) {
      alert('Failed to send connection: ' + err.message);
    } finally {
      setSendingInquiry(false);
    }
  };

  const handleViewAthleteProfile = async (athleteId) => {
    try {
      const res = await api.getScoutedAthleteById(athleteId);
      if (res.latest_assessment) {
        onSelectAthleteProfile(res.latest_assessment);
        setView('profile');
      } else {
        alert('This athlete has created an account but has not completed physical assessments yet.');
      }
    } catch (err) {
      alert('Failed to load athlete profile: ' + err.message);
    }
  };

  return (
    <div className="space-y-8">
      {/* Coach Header Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-radar-card border border-purple-500/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl bg-gradient-to-br from-radar-card via-slate-900 to-purple-950/30">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/40 flex items-center justify-center text-2xl font-black text-purple-400 font-mono">
            {user?.name?.charAt(0) || 'C'}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-2xl font-black text-white">{user?.name}</h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
                {user?.coach_role || 'Scout'}
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1 font-mono">
              <span>Organization: <strong className="text-slate-200">{user?.organization}</strong></span>
              <span>•</span>
              <span>Sport Focus: <strong className="text-purple-300">{user?.sport}</strong></span>
            </div>
          </div>
        </div>

        {/* Quick Scout Stats */}
        <div className="flex items-center space-x-4 text-xs font-mono">
          <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
            <span className="text-[10px] text-slate-500 block uppercase">Mode</span>
            <span className="text-purple-400 font-bold">Talent Scouting</span>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex border-b border-slate-800 space-x-6 text-sm font-medium">
        <button
          onClick={() => setActiveTab('discovery')}
          className={`pb-3 border-b-2 transition flex items-center space-x-2 ${
            activeTab === 'discovery'
              ? 'border-purple-400 text-purple-400 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>🔍 Athlete Discovery</span>
          <span className="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">
            {athletes.length}
          </span>
        </button>

        <button
          onClick={() => setActiveTab('shortlist')}
          className={`pb-3 border-b-2 transition flex items-center space-x-2 ${
            activeTab === 'shortlist'
              ? 'border-purple-400 text-purple-400 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>⭐ Shortlisted Talent</span>
        </button>

        <button
          onClick={() => setActiveTab('connections')}
          className={`pb-3 border-b-2 transition flex items-center space-x-2 ${
            activeTab === 'connections'
              ? 'border-purple-400 text-purple-400 font-bold'
              : 'border-transparent text-slate-400 hover:text-slate-200'
          }`}
        >
          <span>📬 Sent Inquiries</span>
        </button>
      </div>

      {/* Discovery Content */}
      {activeTab === 'discovery' && (
        <div className="space-y-6">
          {/* Search & Filter Toolbar */}
          <div className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-4">
              {/* Search text */}
              <div className="sm:col-span-5 relative">
                <input
                  type="text"
                  placeholder="Search athlete by name or background..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-purple-400"
                />
              </div>

              {/* Sport filter */}
              <div className="sm:col-span-4">
                <select
                  value={sportFilter}
                  onChange={(e) => setSportFilter(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400"
                >
                  <option value="">All Sports / Events</option>
                  <option value="sprinting">Track Sprinting</option>
                  <option value="long_jump">Long Jump / Horizontal Jumps</option>
                  <option value="distance_running">Distance Running</option>
                  <option value="badminton">Badminton</option>
                  <option value="tennis">Tennis</option>
                  <option value="table_tennis">Table Tennis</option>
                  <option value="swimming">Swimming</option>
                  <option value="gymnastics">Artistic Gymnastics</option>
                  <option value="cycling">Track/Road Cycling</option>
                </select>
              </div>

              {/* Sort by */}
              <div className="sm:col-span-3">
                <select
                  value={sortBy}
                  onChange={(e) => setSortBy(e.target.value)}
                  className="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400 font-mono"
                >
                  <option value="overall">Highest Overall Score</option>
                  <option value="speed">Fastest Speed Score</option>
                  <option value="explosive_power">Highest Power Score</option>
                  <option value="agility">Highest Agility Score</option>
                  <option value="reaction_time">Quickest Reaction Score</option>
                  <option value="endurance">Highest Endurance Score</option>
                  <option value="date">Most Recently Assessed</option>
                </select>
              </div>
            </div>

            {/* Advanced Ability Filters Toggle */}
            <div className="pt-2 flex items-center justify-between border-t border-slate-800 text-xs font-mono">
              <button
                type="button"
                onClick={() => setShowAdvancedFilters(!showAdvancedFilters)}
                className="text-purple-400 hover:text-purple-300 font-semibold flex items-center space-x-1"
              >
                <span>{showAdvancedFilters ? '▲ Hide Physical Ability Filters' : '▼ Filter by Physical Ability Scores (Min Speed, Power, etc.)'}</span>
              </button>
              {(minOverall > 0 || minSpeed > 0 || minPower > 0 || minEndurance > 0 || minAgility > 0) && (
                <button
                  type="button"
                  onClick={() => {
                    setMinOverall(0); setMinSpeed(0); setMinPower(0); setMinEndurance(0); setMinAgility(0);
                  }}
                  className="text-rose-400 hover:underline"
                >
                  Clear Ability Thresholds
                </button>
              )}
            </div>

            {/* Ability Threshold Sliders */}
            {showAdvancedFilters && (
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-slate-800/60 text-xs font-mono">
                <div>
                  <label className="text-slate-400 block mb-1">Min Overall: <strong className="text-cyan-400">{minOverall}</strong></label>
                  <input
                    type="range" min="0" max="95" step="5" value={minOverall}
                    onChange={(e) => setMinOverall(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Min Speed: <strong className="text-cyan-400">{minSpeed}</strong></label>
                  <input
                    type="range" min="0" max="95" step="5" value={minSpeed}
                    onChange={(e) => setMinSpeed(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Min Power: <strong className="text-cyan-400">{minPower}</strong></label>
                  <input
                    type="range" min="0" max="95" step="5" value={minPower}
                    onChange={(e) => setMinPower(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Min Agility: <strong className="text-cyan-400">{minAgility}</strong></label>
                  <input
                    type="range" min="0" max="95" step="5" value={minAgility}
                    onChange={(e) => setMinAgility(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
                <div>
                  <label className="text-slate-400 block mb-1">Min Endurance: <strong className="text-cyan-400">{minEndurance}</strong></label>
                  <input
                    type="range" min="0" max="95" step="5" value={minEndurance}
                    onChange={(e) => setMinEndurance(Number(e.target.value))}
                    className="w-full accent-cyan-400"
                  />
                </div>
              </div>
            )}
          </div>

          {/* Athletes List */}
          {loading ? (
            <div className="p-16 text-center text-slate-400 font-mono text-sm animate-pulse">
              Scanning athlete biometric database...
            </div>
          ) : athletes.length === 0 ? (
            <div className="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-3">
              <div className="text-3xl">🔍</div>
              <h3 className="text-lg font-bold text-white">No Athletes Matched Your Criteria</h3>
              <p className="text-xs text-slate-400 max-w-sm mx-auto">
                Try widening your score thresholds, clearing sport filters, or broadening your search terms.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {athletes.map((athlete) => (
                <div
                  key={athlete.athlete_id}
                  className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder hover:border-purple-500/50 transition-all space-y-4 shadow-lg group relative"
                >
                  {/* Top Line */}
                  <div className="flex items-start justify-between">
                    <div>
                      <h4 className="text-xl font-bold text-white group-hover:text-purple-300 transition">
                        {athlete.name}
                      </h4>
                      <div className="flex items-center space-x-2 text-xs text-slate-400 font-mono mt-0.5">
                        <span>{athlete.age} yrs</span>
                        <span>•</span>
                        <span>{athlete.height} cm</span>
                        <span>•</span>
                        <span className="capitalize">{athlete.gender}</span>
                      </div>
                    </div>

                    <div className="flex items-center space-x-2">
                      {/* Shortlist Toggle Button */}
                      <button
                        type="button"
                        onClick={(e) => handleToggleShortlist(athlete.athlete_id, e)}
                        title={athlete.is_shortlisted ? "Remove from Shortlist" : "Add to Shortlist"}
                        className={`p-2 rounded-lg border transition ${
                          athlete.is_shortlisted
                            ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                            : 'bg-slate-900 text-slate-500 border-slate-700 hover:text-white'
                        }`}
                      >
                        {athlete.is_shortlisted ? '★ Shortlisted' : '☆ Shortlist'}
                      </button>

                      {/* Overall Score */}
                      <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[65px]">
                        <span className="text-[10px] text-slate-500 font-mono uppercase block">Score</span>
                        <span className="text-lg font-black font-mono text-cyan-400">
                          {athlete.overall_score || '—'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Sporting background */}
                  {athlete.sporting_background && (
                    <div className="text-xs text-slate-400">
                      <span className="font-semibold text-slate-300">Background:</span> {athlete.sporting_background}
                    </div>
                  )}

                  {/* Ability Scores Pill Matrix */}
                  {athlete.has_assessment ? (
                    <div className="space-y-2 pt-2 border-t border-slate-800/80">
                      <div className="text-[10px] font-mono uppercase text-slate-400 tracking-wider">
                        Biomechanical Performance Matrix
                      </div>
                      <div className="grid grid-cols-4 gap-2 text-[11px] font-mono text-center">
                        <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 block text-[9px]">Speed</span>
                          <span className="text-cyan-400 font-bold">{athlete.scores.speed || 0}</span>
                        </div>
                        <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 block text-[9px]">Power</span>
                          <span className="text-cyan-400 font-bold">{athlete.scores.explosive_power || 0}</span>
                        </div>
                        <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 block text-[9px]">Agility</span>
                          <span className="text-cyan-400 font-bold">{athlete.scores.agility || 0}</span>
                        </div>
                        <div className="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span className="text-slate-500 block text-[9px]">Endurance</span>
                          <span className="text-cyan-400 font-bold">{athlete.scores.endurance || 0}</span>
                        </div>
                      </div>

                      {/* Top sports alignment */}
                      {athlete.top_recommendations?.length > 0 && (
                        <div className="pt-2 flex flex-wrap gap-1.5 items-center">
                          <span className="text-[10px] font-mono text-slate-400 mr-1">Top Alignment:</span>
                          {athlete.top_recommendations.map((rec, i) => (
                            <span key={i} className="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-purple-300">
                              {rec.name} ({rec.match_score}%)
                            </span>
                          ))}
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs text-slate-500 italic">
                      Assessment pending submission by athlete.
                    </div>
                  )}

                  {/* Actions */}
                  <div className="pt-3 border-t border-slate-800 flex items-center justify-between gap-3 text-xs">
                    <button
                      type="button"
                      onClick={() => handleViewAthleteProfile(athlete.athlete_id)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 font-semibold py-2.5 rounded-lg transition text-center"
                    >
                      View Full Profile & Radar →
                    </button>
                    <button
                      type="button"
                      onClick={(e) => handleOpenConnect(athlete, e)}
                      className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2.5 rounded-lg transition"
                    >
                      Connect / Scout
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Shortlist Tab */}
      {activeTab === 'shortlist' && (
        <div className="space-y-6">
          <div className="flex justify-between items-center">
            <div>
              <h3 className="text-xl font-bold text-white">Your Saved Athlete Shortlist</h3>
              <p className="text-xs text-slate-400">Athletes flagged for recruitment, trials, or academy evaluation.</p>
            </div>
          </div>

          {loading ? (
            <div className="p-16 text-center text-slate-400 font-mono text-sm animate-pulse">Loading shortlist...</div>
          ) : shortlistedAthletes.length === 0 ? (
            <div className="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-3">
              <div className="text-3xl">⭐</div>
              <h3 className="text-lg font-bold text-white">No Athletes Shortlisted Yet</h3>
              <p className="text-xs text-slate-400">Click "Shortlist" on any athlete card in Discovery to pin them here.</p>
              <button
                onClick={() => setActiveTab('discovery')}
                className="bg-purple-500 hover:bg-purple-400 text-white font-bold text-xs px-5 py-2.5 rounded-lg transition"
              >
                Go to Discovery
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {shortlistedAthletes.map((athlete) => (
                <div key={athlete.athlete_id} className="p-6 rounded-2xl bg-radar-card border border-amber-500/30 space-y-4 shadow-xl">
                  <div className="flex justify-between items-start">
                    <div>
                      <h4 className="text-xl font-bold text-white">{athlete.name}</h4>
                      <div className="text-xs text-slate-400 font-mono">
                        {athlete.age} yrs • {athlete.height} cm • Score: <strong className="text-cyan-400">{athlete.overall_score}/100</strong>
                      </div>
                    </div>
                    <button
                      onClick={(e) => handleToggleShortlist(athlete.athlete_id, e)}
                      className="text-xs text-rose-400 hover:underline font-mono"
                    >
                      Remove
                    </button>
                  </div>
                  <div className="flex gap-3 text-xs pt-2">
                    <button
                      onClick={() => handleViewAthleteProfile(athlete.athlete_id)}
                      className="flex-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 font-semibold py-2 rounded-lg"
                    >
                      Full Profile
                    </button>
                    <button
                      onClick={(e) => handleOpenConnect(athlete, e)}
                      className="bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2 rounded-lg"
                    >
                      Send Message
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sent Inquiries Tab */}
      {activeTab === 'connections' && (
        <div className="space-y-6">
          <div>
            <h3 className="text-xl font-bold text-white">Scouting Connection Inquiries</h3>
            <p className="text-xs text-slate-400">Formal recruitment and trial communications sent to athletes.</p>
          </div>

          {loading ? (
            <div className="p-16 text-center text-slate-400 font-mono text-sm animate-pulse">Loading inquiries...</div>
          ) : connections.length === 0 ? (
            <div className="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-2">
              <div className="text-3xl">📬</div>
              <h3 className="text-lg font-bold text-white">No Scouting Inquiries Sent Yet</h3>
              <p className="text-xs text-slate-400">Reach out to promising talent by clicking "Connect / Scout" on athlete cards.</p>
            </div>
          ) : (
            <div className="space-y-4">
              {connections.map((c) => (
                <div key={c._id} className="p-5 rounded-xl bg-radar-card border border-radar-cardBorder space-y-3">
                  <div className="flex justify-between items-start text-xs font-mono">
                    <div>
                      <span className="text-purple-400 uppercase font-bold tracking-wider">{c.inquiry_type}</span>
                      <h4 className="text-base font-bold text-white font-sans mt-0.5">To: {c.athlete_name}</h4>
                    </div>
                    <span className="text-slate-400">{new Date(c.created_at).toLocaleDateString()}</span>
                  </div>
                  <p className="text-xs text-slate-300 p-3 rounded-lg bg-slate-900 border border-slate-800 whitespace-pre-line leading-relaxed font-sans">
                    {c.message}
                  </p>
                  <div className="text-[11px] font-mono text-slate-500 flex justify-between">
                    <span>Contact Email Provided: {c.contact_email}</span>
                    <span className="text-emerald-400 font-bold uppercase">Status: {c.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Connect Modal */}
      {connectingAthlete && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm animate-fade-in">
          <div className="max-w-lg w-full p-6 sm:p-8 rounded-2xl bg-radar-card border border-purple-500/40 shadow-2xl space-y-5">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs font-mono text-purple-400 uppercase tracking-wider">Scouting Outreach</span>
                <h3 className="text-xl font-bold text-white mt-0.5">Connect with {connectingAthlete.name}</h3>
              </div>
              <button
                onClick={() => setConnectingAthlete(null)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {inquirySuccess ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono text-center">
                {inquirySuccess}
              </div>
            ) : (
              <form onSubmit={handleSendConnection} className="space-y-4 text-xs">
                <div>
                  <label className="block text-slate-300 font-medium mb-1">Inquiry Type</label>
                  <select
                    value={inquiryType}
                    onChange={(e) => setInquiryType(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400 font-mono"
                  >
                    <option value="Trial Invitation">Varsity / Academy Trial Invitation</option>
                    <option value="Scholarship Evaluation">Athletic Scholarship Evaluation</option>
                    <option value="Direct Recruitment">Direct Athletic Recruitment</option>
                    <option value="General Scouting Inquiry">General Biomechanical Scouting Inquiry</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Personalized Message *</label>
                  <textarea
                    rows="5"
                    required
                    value={inquiryMessage}
                    onChange={(e) => setInquiryMessage(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400 font-sans leading-relaxed"
                  />
                </div>

                <div>
                  <label className="block text-slate-300 font-medium mb-1">Coach Direct Contact Email</label>
                  <input
                    type="email"
                    required
                    value={contactEmail}
                    onChange={(e) => setContactEmail(e.target.value)}
                    className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400"
                  />
                </div>

                <div className="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => setConnectingAthlete(null)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingInquiry}
                    className="px-6 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 disabled:opacity-50 text-white font-bold shadow-md"
                  >
                    {sendingInquiry ? 'Sending...' : 'Send Inquiry'}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
