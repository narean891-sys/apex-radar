import React, { useState, useEffect } from 'react';
import api from '../services/api';
import RadarChart from '../components/RadarChart';
import { Camera, Video, Edit3, ArrowRight } from 'lucide-react';

export default function DashboardPage({ user, setView, onSelectAssessment }) {
  const [assessments, setAssessments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    loadDashboardData();
  }, []);

  const loadDashboardData = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getAthleteAssessments();
      setAssessments(res.assessments || []);
    } catch (err) {
      setError(err.message || 'Failed to load athlete assessments.');
    } finally {
      setLoading(false);
    }
  };

  const latestAssessment = assessments.length > 0 ? assessments[0] : null;

  return (
    <div className="space-y-8">
      {/* Athlete Header Card */}
      <div className="p-6 sm:p-8 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl">
        <div className="flex items-center space-x-4">
          <div className="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-2xl font-black text-cyan-400 font-mono glow-cyan">
            {user?.name?.charAt(0) || 'A'}
          </div>
          <div>
            <div className="flex items-center space-x-2">
              <h2 className="text-2xl font-black text-white">{user?.name}</h2>
              <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                Verified Athlete
              </span>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1 font-mono">
              <span>Age: <strong className="text-slate-200">{user?.age} yrs</strong></span>
              <span>•</span>
              <span>Height: <strong className="text-slate-200">{user?.height} cm</strong></span>
              <span>•</span>
              <span>Gender: <strong className="text-slate-200 capitalize">{user?.gender}</strong></span>
              {user?.sporting_background && (
                <>
                  <span>•</span>
                  <span>Background: <strong className="text-slate-200">{user?.sporting_background}</strong></span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* 3 Quick Assessment Actions */}
        <div className="flex flex-wrap items-center gap-2.5 w-full md:w-auto text-xs font-semibold">
          <button
            onClick={() => setView('assessment')}
            className="flex-1 sm:flex-none bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center justify-center space-x-1.5 glow-cyan"
          >
            <Camera className="w-4 h-4" />
            <span>📷 Live Camera</span>
          </button>
          <button
            onClick={() => setView('assessment')}
            className="flex-1 sm:flex-none bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center justify-center space-x-1.5"
          >
            <Video className="w-4 h-4" />
            <span>🎥 Upload Video</span>
          </button>
          <button
            onClick={() => setView('assessment')}
            className="flex-1 sm:flex-none bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3.5 py-2.5 rounded-xl transition flex items-center justify-center space-x-1.5"
          >
            <Edit3 className="w-4 h-4" />
            <span>✏️ Manual</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="p-12 text-center text-slate-400 font-mono text-sm animate-pulse">
          Loading athlete physical profile data...
        </div>
      ) : error ? (
        <div className="p-6 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {error}
        </div>
      ) : latestAssessment ? (
        /* Latest Assessment Showcase */
        <div className="space-y-8">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
            {/* Overview & Score Card */}
            <div className="lg:col-span-5 p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col justify-between space-y-6">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">Latest Assessment</span>
                  {latestAssessment.video_assessment ? (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold">
                      MediaPipe Verified
                    </span>
                  ) : latestAssessment.camera_assessment ? (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                      Live Camera / MediaPipe
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-slate-800 text-slate-400 border border-slate-700">
                      Manually Entered
                    </span>
                  )}
                </div>
                <div className="flex items-baseline justify-between mt-2">
                  <h3 className="text-xl font-bold text-white">Physical Profile Overview</h3>
                  <span className="text-xs text-slate-400 font-mono">
                    {new Date(latestAssessment.created_at).toLocaleDateString()}
                  </span>
                </div>

                {/* Big Score Box */}
                <div className="mt-4 p-5 rounded-xl bg-slate-900 border border-slate-800 flex items-center space-x-4">
                  <div className="text-5xl font-black font-mono text-cyan-400">
                    {latestAssessment.physical_profile?.overall_score || 0}
                  </div>
                  <div>
                    <span className="text-xs font-semibold text-slate-200 block">Overall Athletic Score</span>
                    <span className="text-[11px] text-slate-400">
                      Normalized benchmark calculated across 8 physical abilities
                    </span>
                  </div>
                </div>

                {/* Top Strengths Summary */}
                <div className="mt-5 space-y-2">
                  <span className="text-xs font-semibold uppercase tracking-wider text-slate-300 block">
                    Key Measurable Strengths:
                  </span>
                  <div className="space-y-1.5">
                    {(latestAssessment.physical_profile?.strongest_abilities || []).map((ability) => (
                      <div
                        key={ability.key}
                        className="flex justify-between items-center text-xs p-2 rounded bg-slate-900 border border-slate-800"
                      >
                        <span className="text-slate-300 font-medium">{ability.label}</span>
                        <span className="font-mono text-cyan-400 font-bold">{ability.score} / 100</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <button
                onClick={() => {
                  onSelectAssessment(latestAssessment);
                  setView('profile');
                }}
                className="w-full bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 hover:border-cyan-400 font-bold text-xs py-3 rounded-lg transition text-center flex items-center justify-center space-x-1.5"
              >
                <span>View Full Profile & Recommendations</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Radar Chart Display */}
            <div className="lg:col-span-7 p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col items-center justify-center">
              <div className="w-full flex justify-between items-center mb-2 px-2 text-xs font-mono">
                <span className="text-slate-400">Biomechanical Talent Radar</span>
                <span className="text-emerald-400 font-bold">8 Physical Dimensions</span>
              </div>
              <RadarChart scores={latestAssessment.physical_profile?.scores || {}} size={360} />
            </div>
          </div>

          {/* Previous Assessments History */}
          <div className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
            <h3 className="text-lg font-bold text-white">Previous Assessments History</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="pb-3 font-semibold">Date</th>
                    <th className="pb-3 font-semibold">Method</th>
                    <th className="pb-3 font-semibold">Overall Score</th>
                    <th className="pb-3 font-semibold">Top Strength</th>
                    <th className="pb-3 font-semibold">Top Sport Match</th>
                    <th className="pb-3 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/60">
                  {assessments.map((item, idx) => (
                    <tr key={idx} className="hover:bg-slate-800/40 transition">
                      <td className="py-3 text-slate-300">
                        {new Date(item.created_at).toLocaleDateString()}
                      </td>
                      <td className="py-3">
                        {item.video_assessment ? (
                          <span className="text-purple-300 font-bold px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-[10px]">
                            MediaPipe Verified
                          </span>
                        ) : item.camera_assessment ? (
                          <span className="text-emerald-300 font-bold px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[10px]">
                            Live Camera / MediaPipe
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[10px] px-2 py-0.5 rounded bg-slate-800">
                            Manually Entered
                          </span>
                        )}
                      </td>
                      <td className="py-3 font-bold text-cyan-400">
                        {item.physical_profile?.overall_score || 'N/A'}/100
                      </td>
                      <td className="py-3 text-slate-300">
                        {item.physical_profile?.strongest_abilities?.[0]?.label || '—'}
                      </td>
                      <td className="py-3 text-emerald-400">
                        {item.recommendations?.[0]?.name || '—'} ({item.recommendations?.[0]?.match_score}%)
                      </td>
                      <td className="py-3 text-right">
                        <button
                          onClick={() => {
                            onSelectAssessment(item);
                            setView('profile');
                          }}
                          className="text-cyan-400 hover:text-cyan-300 font-semibold underline"
                        >
                          View Profile
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        /* Empty State */
        <div className="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-5">
          <div className="text-4xl">🎯</div>
          <h3 className="text-xl font-bold text-white">No Physical Assessments Yet</h3>
          <p className="text-xs text-slate-400 max-w-md mx-auto leading-relaxed">
            Choose your preferred assessment method below: perform a live test using your webcam, upload a recorded test video for MediaPipe AI verification, or enter your stopwatch & tape measurements manually.
          </p>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <button
              onClick={() => setView('assessment')}
              className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-6 py-3 rounded-xl shadow-lg transition flex items-center space-x-1.5 glow-cyan"
            >
              <Camera className="w-4 h-4" />
              <span>📷 Live Camera Test</span>
            </button>
            <button
              onClick={() => setView('assessment')}
              className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-6 py-3 rounded-xl shadow-lg transition flex items-center space-x-1.5"
            >
              <Video className="w-4 h-4" />
              <span>🎥 Upload Recorded Video</span>
            </button>
            <button
              onClick={() => setView('assessment')}
              className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold text-xs px-5 py-3 rounded-xl transition flex items-center space-x-1.5"
            >
              <Edit3 className="w-4 h-4" />
              <span>✏️ Manual Input</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
