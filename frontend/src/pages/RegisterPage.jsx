import React, { useState } from 'react';
import api, { setAuthToken } from '../services/api';

export default function RegisterPage({ setView, onAuthSuccess }) {
  const [role, setRole] = useState('athlete'); // 'athlete' | 'coach'

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    // Athlete fields
    age: '',
    gender: 'male',
    height: '',
    sporting_background: '',
    // Coach fields
    sport: '',
    organization: '',
    coach_role: 'Coach'
  });

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(null);

    // Basic frontend validation
    if (!formData.name.trim() || !formData.email.trim() || !formData.password) {
      setError('Please fill in all required account credentials.');
      return;
    }
    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }

    if (role === 'athlete') {
      if (!formData.age || !formData.height) {
        setError('Age and height are required for athlete profiling.');
        return;
      }
    } else {
      if (!formData.sport.trim() || !formData.organization.trim()) {
        setError('Sport/Event focus and Organization name are required for Coach/Scout accounts.');
        return;
      }
    }

    setLoading(true);
    try {
      const payload = {
        name: formData.name.trim(),
        email: formData.email.trim().toLowerCase(),
        password: formData.password,
        role: role,
        ...(role === 'athlete' ? {
          age: parseInt(formData.age, 10),
          gender: formData.gender,
          height: parseFloat(formData.height),
          sporting_background: formData.sporting_background.trim()
        } : {
          sport: formData.sport.trim(),
          organization: formData.organization.trim(),
          coach_role: formData.coach_role.trim()
        })
      };

      const res = await api.register(payload);
      if (res.token && res.user) {
        setAuthToken(res.token);
        onAuthSuccess(res.user);
        setView(role === 'coach' ? 'coach_dashboard' : 'dashboard');
      }
    } catch (err) {
      setError(err.data?.error || err.data?.details?.join(', ') || err.message || 'Registration failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-8 p-8 rounded-2xl bg-radar-card border border-radar-cardBorder shadow-2xl space-y-6">
      <div className="text-center space-y-1">
        <h2 className="text-2xl font-black text-white">Create Apex Radar Account</h2>
        <p className="text-xs text-slate-400">
          Choose your account type to access specialized athletic tools.
        </p>
      </div>

      {/* Role Selection Tabs */}
      <div className="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono">
        <button
          type="button"
          onClick={() => { setRole('athlete'); setError(null); }}
          className={`py-2.5 rounded-lg font-bold transition flex items-center justify-center space-x-1.5 ${
            role === 'athlete'
              ? 'bg-cyan-500 text-slate-950 shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span>🏃 Athlete</span>
        </button>
        <button
          type="button"
          onClick={() => { setRole('coach'); setError(null); }}
          className={`py-2.5 rounded-lg font-bold transition flex items-center justify-center space-x-1.5 ${
            role === 'coach'
              ? 'bg-purple-500 text-white shadow-md'
              : 'text-slate-400 hover:text-white'
          }`}
        >
          <span>📋 Coach / Scout</span>
        </button>
      </div>

      {error && (
        <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs leading-relaxed">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        {/* Common Credentials */}
        <div>
          <label className="block text-slate-300 font-medium mb-1">Full Name *</label>
          <input
            type="text"
            name="name"
            required
            placeholder={role === 'athlete' ? 'e.g. Jordan Sprint' : 'e.g. Coach Sarah Jenkins'}
            value={formData.name}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400 transition"
          />
        </div>

        <div>
          <label className="block text-slate-300 font-medium mb-1">Email Address *</label>
          <input
            type="email"
            name="email"
            required
            placeholder={role === 'athlete' ? 'athlete@apexradar.io' : 'coach@athletics.org'}
            value={formData.email}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400 transition"
          />
        </div>

        <div>
          <label className="block text-slate-300 font-medium mb-1">Password *</label>
          <input
            type="password"
            name="password"
            required
            placeholder="At least 6 characters"
            value={formData.password}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400 transition"
          />
        </div>

        {/* Role-Specific Fields */}
        {role === 'athlete' ? (
          <>
            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 font-medium mb-1">Age * (Years)</label>
                <input
                  type="number"
                  name="age"
                  required
                  min="8"
                  max="99"
                  placeholder="e.g. 19"
                  value={formData.age}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400 transition"
                />
              </div>

              <div>
                <label className="block text-slate-300 font-medium mb-1">Height * (cm)</label>
                <input
                  type="number"
                  name="height"
                  required
                  min="90"
                  max="260"
                  step="0.5"
                  placeholder="e.g. 178"
                  value={formData.height}
                  onChange={handleChange}
                  className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400 transition"
                />
              </div>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Gender *</label>
              <select
                name="gender"
                value={formData.gender}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400 transition"
              >
                <option value="male">Male</option>
                <option value="female">Female</option>
                <option value="other">Other</option>
                <option value="prefer_not_to_say">Prefer not to say</option>
              </select>
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Sporting Background (Optional)</label>
              <input
                type="text"
                name="sporting_background"
                placeholder="e.g. High school track, casual soccer, none"
                value={formData.sporting_background}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400 transition"
              />
            </div>
          </>
        ) : (
          <>
            <div>
              <label className="block text-slate-300 font-medium mb-1">Primary Sport / Event Focus *</label>
              <input
                type="text"
                name="sport"
                required
                placeholder="e.g. Track & Field, Swimming, Badminton, Tennis"
                value={formData.sport}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400 transition"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Organization / College / Academy *</label>
              <input
                type="text"
                name="organization"
                required
                placeholder="e.g. Metro Olympic Academy, Stanford Athletics"
                value={formData.organization}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400 transition"
              />
            </div>

            <div>
              <label className="block text-slate-300 font-medium mb-1">Scouting Role Title *</label>
              <select
                name="coach_role"
                value={formData.coach_role}
                onChange={handleChange}
                className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400 transition"
              >
                <option value="Coach">Coach</option>
                <option value="Head Coach">Head Coach</option>
                <option value="Assistant Coach">Assistant Coach</option>
                <option value="Scout">Talent Scout</option>
                <option value="Recruiter">Collegiate Recruiter</option>
                <option value="Technical Director">Technical Director</option>
              </select>
            </div>
          </>
        )}

        <button
          type="submit"
          disabled={loading}
          className={`w-full mt-4 font-bold py-3 rounded-lg shadow-lg transition flex items-center justify-center space-x-2 ${
            role === 'athlete'
              ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 shadow-cyan-500/20'
              : 'bg-purple-500 hover:bg-purple-400 text-white shadow-purple-500/20'
          }`}
        >
          {loading ? (
            <span>Creating {role === 'coach' ? 'Coach' : 'Athlete'} Account...</span>
          ) : (
            <span>Complete Registration as {role === 'coach' ? 'Coach/Scout' : 'Athlete'}</span>
          )}
        </button>
      </form>

      <div className="text-center text-xs text-slate-400">
        Already registered?{' '}
        <button
          onClick={() => setView('login')}
          className="text-cyan-400 hover:underline font-semibold"
        >
          Sign in here
        </button>
      </div>
    </div>
  );
}
