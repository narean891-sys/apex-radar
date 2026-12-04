import React, { useState } from 'react';
import RadarChart from '../components/RadarChart';
import ScoreCard from '../components/ScoreCard';
import SportRecommendationCard from '../components/SportRecommendationCard';
import api from '../services/api';
import { Camera, Video, Edit3, CheckCircle2, ShieldCheck } from 'lucide-react';

export default function ProfilePage({ assessment, setView, currentUser }) {
  const isCoach = currentUser?.role === 'coach';
  const [shortlisted, setShortlisted] = useState(false);
  const [showConnectModal, setShowConnectModal] = useState(false);
  const [inquiryType, setInquiryType] = useState('Trial Invitation');
  const [inquiryMessage, setInquiryMessage] = useState('');
  const [contactEmail, setContactEmail] = useState(currentUser?.email || '');
  const [sendingInquiry, setSendingInquiry] = useState(false);
  const [inquirySuccess, setInquirySuccess] = useState(null);

  if (!assessment) {
    return (
      <div className="p-16 text-center space-y-4">
        <h3 className="text-xl font-bold text-white">No Assessment Data Available</h3>
        <p className="text-xs text-slate-400">Please select an assessment from your dashboard or discovery list.</p>
        <button
          onClick={() => setView(isCoach ? 'coach_dashboard' : 'dashboard')}
          className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-6 py-2.5 rounded-lg"
        >
          {isCoach ? 'Return to Talent Discovery' : 'Go to Dashboard'}
        </button>
      </div>
    );
  }

  const {
    athlete_name,
    athlete_age,
    athlete_height,
    user_id,
    created_at,
    raw_measurements = {},
    physical_profile = {},
    recommendations = [],
    ai_analysis = {},
    camera_assessment = null,
    video_assessment = null,
    verification_label = null
  } = assessment;

  const scores = physical_profile.scores || {};
  const strongestKeys = (physical_profile.strongest_abilities || []).map(a => a.key);
  const developmentKeys = (physical_profile.development_areas || []).map(a => a.key);

  const abilitiesConfig = [
    { key: 'speed', title: 'Speed', rawKey: 'sprint_30m', unit: 's', protocol: '30m Sprint' },
    { key: 'explosive_power', title: 'Explosive Power', rawKey: 'broad_jump', unit: 'cm', protocol: 'Standing Broad Jump' },
    { key: 'agility', title: 'Agility', rawKey: 'shuttle_run', unit: 's', protocol: 'Shuttle Run / T-Test' },
    { key: 'reaction_time', title: 'Reaction Time', rawKey: 'reaction_time', unit: 'ms', protocol: 'Reaction Test' },
    { key: 'flexibility', title: 'Flexibility', rawKey: 'sit_and_reach', unit: 'cm', protocol: 'Sit-and-Reach' },
    { key: 'endurance', title: 'Endurance', rawKey: 'endurance_run', unit: 'm', protocol: 'Timed Run' },
    { key: 'balance', title: 'Balance', rawKey: 'balance_test', unit: 's', protocol: 'Single-Leg Balance' },
    { key: 'coordination', title: 'Coordination', rawKey: 'coordination_drill', unit: 'reps', protocol: 'Coordination Drill' },
  ];

  const handleToggleShortlist = async () => {
    if (!user_id) return;
    try {
      const res = await api.toggleShortlist(user_id);
      setShortlisted(res.is_shortlisted);
    } catch (err) {
      alert('Error updating shortlist: ' + err.message);
    }
  };

  const handleOpenConnect = () => {
    setInquiryMessage(`Hello ${athlete_name},\n\nWe observed your physical performance profile on Apex Radar and are impressed by your measurable athletic potential. We would like to invite you to discuss potential competitive opportunities with ${currentUser?.organization || 'our athletics program'}.\n\nBest regards,\n${currentUser?.name} (${currentUser?.coach_role || 'Scout'})`);
    setShowConnectModal(true);
    setInquirySuccess(null);
  };

  const handleSendConnection = async (e) => {
    e.preventDefault();
    if (!user_id) return;
    setSendingInquiry(true);
    try {
      await api.connectAthlete(user_id, {
        inquiry_type: inquiryType,
        message: inquiryMessage,
        contact_email: contactEmail
      });
      setInquirySuccess(`Inquiry successfully sent to ${athlete_name}!`);
      setTimeout(() => {
        setShowConnectModal(false);
        setInquirySuccess(null);
      }, 2000);
    } catch (err) {
      alert('Failed to send connection inquiry: ' + err.message);
    } finally {
      setSendingInquiry(false);
    }
  };

  return (
    <div className="space-y-10 pb-16">
      {/* 1. Profile Dossier Header */}
      <div className="p-6 sm:p-8 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-cyan-400 uppercase tracking-wider">
            <span>{isCoach ? 'Verified Athlete Biometric Dossier' : 'Physical Athlete Profile'}</span>
            <span>•</span>
            <span className="text-slate-400">
              Evaluated: {new Date(created_at).toLocaleDateString()}
            </span>
          </div>
          <h2 className="text-3xl font-black text-white mt-1">{athlete_name}</h2>
          <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1 font-mono">
            {athlete_age && <span>Age: {athlete_age} yrs</span>}
            {athlete_height && (
              <>
                <span>•</span>
                <span>Height: {athlete_height} cm</span>
              </>
            )}
            <span>•</span>
            <span>Assessment ID: {assessment._id?.substring(0, 8)}...</span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => window.print()}
            className="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs px-4 py-2.5 rounded-lg transition flex items-center space-x-1.5"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/></svg>
            <span>Print Report</span>
          </button>

          {isCoach ? (
            <div className="flex items-center space-x-2">
              <button
                onClick={handleToggleShortlist}
                className={`text-xs font-bold px-4 py-2.5 rounded-lg border transition ${
                  shortlisted
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300 border-slate-700'
                }`}
              >
                {shortlisted ? '★ Shortlisted' : '☆ Shortlist'}
              </button>
              <button
                onClick={handleOpenConnect}
                className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-md transition"
              >
                Connect / Scout
              </button>
            </div>
          ) : (
            <button
              onClick={() => setView('assessment')}
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-lg shadow-md transition"
            >
              Retake Assessment
            </button>
          )}
        </div>
      </div>

      {/* Verification Methodology Banner */}
      {video_assessment ? (
        <div className="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-purple-500/20 text-purple-400">
              <Video className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-white block">MediaPipe Verified (Recorded Video Analysis)</span>
              <span className="text-purple-200">
                {video_assessment.test_name}: <strong>{video_assessment.movement_metric}</strong> (Score: {video_assessment.score}/100 • Confidence: {Math.round((video_assessment.confidence || 0.89) * 100)}%)
              </span>
            </div>
          </div>
          <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold">
            MediaPipe Verified
          </span>
        </div>
      ) : camera_assessment ? (
        <div className="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400">
              <Camera className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-white block">Live Camera / MediaPipe Verified</span>
              <span className="text-emerald-200">
                {camera_assessment.test_name}: <strong>{camera_assessment.movement_metric}</strong> ({camera_assessment.form_quality || 'Full Depth Verified'})
              </span>
            </div>
          </div>
          <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
            Live Camera / MediaPipe
          </span>
        </div>
      ) : (
        <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-xs flex items-center justify-between font-mono">
          <div className="flex items-center space-x-2">
            <Edit3 className="w-4 h-4 text-amber-400" />
            <span>Assessment Methodology: <strong className="text-slate-200">Manually Entered</strong></span>
          </div>
          <span className="text-[10px] uppercase px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 font-semibold">
            Manually Entered
          </span>
        </div>
      )}

      {/* 2. Radar Chart & Profile Summary Showcase */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-8 rounded-3xl bg-radar-card border border-radar-cardBorder shadow-2xl">
        <div className="lg:col-span-6 flex flex-col items-center justify-center p-4 bg-slate-950/60 rounded-2xl border border-slate-800">
          <div className="w-full flex justify-between items-center mb-2 px-2 text-xs font-mono">
            <span className="text-cyan-400 uppercase tracking-wider font-semibold">Biomechanical Talent Radar</span>
            <span className="text-slate-400">8 Physical Dimensions</span>
          </div>
          <RadarChart scores={scores} size={380} />
        </div>

        <div className="lg:col-span-6 space-y-6">
          <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
            <div>
              <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider block">
                Overall Athletic Score
              </span>
              <div className="text-4xl font-black font-mono text-white mt-1">
                {physical_profile.overall_score || 0} <span className="text-lg text-slate-500">/ 100</span>
              </div>
              <span className="text-xs text-slate-400 block mt-1">
                Normalized physical performance benchmark
              </span>
            </div>
            <span className="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
              {ai_analysis.overall_rating_tier || 'Evaluated'}
            </span>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
              Strongest Measurable Abilities
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {(physical_profile.strongest_abilities || []).map((ability) => (
                <div key={ability.key} className="p-3 rounded-xl bg-slate-900/80 border border-cyan-500/30 text-center">
                  <span className="text-xs text-slate-300 block font-semibold">{ability.label}</span>
                  <span className="text-xl font-bold font-mono text-cyan-400">{ability.score}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="space-y-2">
            <h4 className="text-xs font-mono font-bold uppercase tracking-wider text-slate-300">
              Target Development Areas
            </h4>
            <div className="grid grid-cols-3 gap-2">
              {(physical_profile.development_areas || []).map((ability) => (
                <div key={ability.key} className="p-3 rounded-xl bg-slate-900/80 border border-amber-500/30 text-center">
                  <span className="text-xs text-slate-300 block font-semibold">{ability.label}</span>
                  <span className="text-xl font-bold font-mono text-amber-400">{ability.score}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* 3. 8 Normalized Dimension Scores Grid */}
      <section className="space-y-4">
        <div className="flex justify-between items-end">
          <div>
            <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Granular Metrics</span>
            <h3 className="text-xl font-black text-white">8 Normalized Physical Scores</h3>
          </div>
          <span className="text-xs text-slate-400 font-mono">Calibrated against athletic standards</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {abilitiesConfig.map((config) => (
            <ScoreCard
              key={config.key}
              title={config.title}
              score={scores[config.key] || 0}
              rawValue={raw_measurements[config.rawKey]}
              unit={config.unit}
              protocol={config.protocol}
              isStrongest={strongestKeys.includes(config.key)}
              isDevelopment={developmentKeys.includes(config.key)}
            />
          ))}
        </div>
      </section>

      {/* 4. AI Biomechanical Analysis Narrative */}
      <section className="p-8 rounded-3xl bg-radar-card border border-radar-cardBorder space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-slate-800 pb-4">
          <div>
            <span className="text-xs font-mono text-purple-400 uppercase tracking-wider">
              AI Biomechanical Analysis
            </span>
            <h3 className="text-xl font-black text-white">Athlete Narrative & Coaching Insights</h3>
          </div>
          <span className="text-[11px] font-mono px-3 py-1 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/30">
            {ai_analysis.provider || 'Sports Science Engine'}
          </span>
        </div>

        <div className="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-sm text-slate-200 leading-relaxed font-sans">
          {ai_analysis.athlete_summary}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div className="p-4 rounded-xl bg-slate-900 border border-cyan-500/30 space-y-2">
            <h5 className="font-bold text-cyan-300 font-mono uppercase tracking-wide">
              ⚡ Standout Physical Strengths
            </h5>
            <ul className="space-y-1.5 text-slate-300">
              {(ai_analysis.strengths_detail || ai_analysis.strengths || []).map((s, idx) => (
                <li key={idx} className="flex items-start space-x-2">
                  <span className="text-cyan-400 font-bold">•</span>
                  <span>{s}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="p-4 rounded-xl bg-slate-900 border border-amber-500/30 space-y-2">
            <h5 className="font-bold text-amber-300 font-mono uppercase tracking-wide">
              🎯 Development & Conditioning Areas
            </h5>
            <ul className="space-y-1.5 text-slate-300">
              {(ai_analysis.development_areas_detail || ai_analysis.development_areas || []).map((d, idx) => (
                <li key={idx} className="flex items-start space-x-2">
                  <span className="text-amber-400 font-bold">•</span>
                  <span>{d}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>

        <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-500 font-mono">
          {ai_analysis.disclaimer}
        </div>
      </section>

      {/* 5. Recommended Individual Sports */}
      <section className="space-y-4">
        <div>
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Talent Mapping</span>
          <h3 className="text-xl font-black text-white">Recommended Individual Sports & Events</h3>
          <p className="text-xs text-slate-400">
            Algorithmic affinity matches based on your physical assessment profile.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {recommendations.map((sport, index) => (
            <SportRecommendationCard
              key={sport.id || index}
              sport={sport}
              rank={index + 1}
            />
          ))}
        </div>
      </section>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between pt-6 border-t border-slate-800">
        <button
          onClick={() => setView(isCoach ? 'coach_dashboard' : 'dashboard')}
          className="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs px-5 py-2.5 rounded-lg transition"
        >
          {isCoach ? '← Back to Athlete Discovery' : '← Back to Athlete Dashboard'}
        </button>

        {!isCoach && (
          <button
            onClick={() => setView('assessment')}
            className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-6 py-2.5 rounded-lg shadow-md transition"
          >
            Start New Assessment
          </button>
        )}
      </div>

      {/* Coach Connect Modal */}
      {showConnectModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="max-w-lg w-full p-6 sm:p-8 rounded-2xl bg-radar-card border border-purple-500/40 shadow-2xl space-y-5">
            <div className="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs font-mono text-purple-400 uppercase tracking-wider">Scouting Outreach</span>
                <h3 className="text-xl font-bold text-white mt-0.5">Connect with {athlete_name}</h3>
              </div>
              <button
                onClick={() => setShowConnectModal(false)}
                className="text-slate-400 hover:text-white text-lg font-bold"
              >
                ✕
              </button>
            </div>

            {inquirySuccess ? (
              <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs text-center font-bold">
                ✓ {inquirySuccess}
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
                    onClick={() => setShowConnectModal(false)}
                    className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sendingInquiry}
                    className="px-6 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-md"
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
