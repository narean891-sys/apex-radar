import React, { useState } from 'react';
import api, { setAuthToken } from '../services/api';

export default function LoginPage({ setView, onAuthSuccess }) {
  const [formData, setFormData] = useState({
    email: '',
    password: ''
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

    if (!formData.email || !formData.password) {
      setError('Email and password are required.');
      return;
    }

    setLoading(true);
    try {
      const res = await api.login({
        email: formData.email.trim().toLowerCase(),
        password: formData.password
      });

      if (res.token && res.user) {
        setAuthToken(res.token);
        onAuthSuccess(res.user);
        setView('dashboard');
      }
    } catch (err) {
      setError(err.data?.error || err.message || 'Invalid email or password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-md mx-auto my-16 p-8 rounded-2xl bg-radar-card border border-radar-cardBorder shadow-2xl">
      <div className="text-center space-y-2 mb-8">
        <h2 className="text-2xl font-black text-white">Athlete Sign In</h2>
        <p className="text-xs text-slate-400">
          Access your physical assessment history, radar profile, and sports insights.
        </p>
      </div>

      {error && (
        <div className="mb-6 p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit} className="space-y-4 text-xs">
        <div>
          <label className="block text-slate-300 font-medium mb-1">Email Address</label>
          <input
            type="email"
            name="email"
            required
            placeholder="athlete@apexradar.io"
            value={formData.email}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition"
          />
        </div>

        <div>
          <label className="block text-slate-300 font-medium mb-1">Password</label>
          <input
            type="password"
            name="password"
            required
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleChange}
            className="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white placeholder-slate-500 focus:outline-none focus:border-cyan-400 transition"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full mt-4 bg-cyan-500 hover:bg-cyan-400 disabled:opacity-50 text-slate-950 font-bold py-3 rounded-lg shadow-lg hover:shadow-cyan-500/20 transition flex items-center justify-center space-x-2"
        >
          {loading ? <span>Signing in...</span> : <span>Sign In</span>}
        </button>
      </form>

      <div className="mt-6 text-center text-xs text-slate-400">
        New to Apex Radar?{' '}
        <button
          onClick={() => setView('register')}
          className="text-cyan-400 hover:underline font-semibold"
        >
          Register an Athlete Profile
        </button>
      </div>
    </div>
  );
}
