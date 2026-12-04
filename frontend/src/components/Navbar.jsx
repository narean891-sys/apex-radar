import React from 'react';

export default function Navbar({ currentView, setView, user, onLogout }) {
  const isCoach = user?.role === 'coach';

  return (
    <header className="border-b border-radar-cardBorder bg-radar-card/90 backdrop-blur-md sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        {/* Brand */}
        <div 
          onClick={() => setView('landing')} 
          className="flex items-center space-x-3 cursor-pointer group"
        >
          <div className="w-10 h-10 rounded-lg bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center glow-cyan group-hover:border-cyan-400 transition">
            <svg className="w-6 h-6 text-cyan-400" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <circle cx="12" cy="12" r="10" />
              <circle cx="12" cy="12" r="6" />
              <circle cx="12" cy="12" r="2" />
              <line x1="12" y1="2" x2="12" y2="6" />
              <line x1="12" y1="18" x2="12" y2="22" />
              <line x1="2" y1="12" x2="6" y2="12" />
              <line x1="18" y1="12" x2="22" y2="12" />
            </svg>
          </div>
          <div>
            <span className="text-xl font-black tracking-wider text-white">APEX <span className="text-cyan-400">RADAR</span></span>
            <span className="block text-[10px] text-slate-400 font-mono tracking-tight">TALENT IDENTIFICATION</span>
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="hidden md:flex items-center space-x-6 text-sm font-medium">
          <button
            onClick={() => setView('landing')}
            className={`transition ${currentView === 'landing' ? 'text-cyan-400 font-bold' : 'text-slate-300 hover:text-white'}`}
          >
            Overview
          </button>
          
          <button
            onClick={() => setView('abilities')}
            className={`transition ${currentView === 'abilities' ? 'text-cyan-400 font-bold' : 'text-slate-300 hover:text-white'}`}
          >
            Abilities
          </button>

          {user && (
            isCoach ? (
              <button
                onClick={() => setView('coach_dashboard')}
                className={`transition ${currentView === 'coach_dashboard' ? 'text-purple-400 font-bold' : 'text-slate-300 hover:text-white'}`}
              >
                Talent Discovery
              </button>
            ) : (
              <button
                onClick={() => setView('dashboard')}
                className={`transition ${currentView === 'dashboard' ? 'text-cyan-400 font-bold' : 'text-slate-300 hover:text-white'}`}
              >
                Athlete Dashboard
              </button>
            )
          )}
        </nav>

        {/* Auth CTA Actions */}
        <div className="flex items-center space-x-3">
          {user ? (
            <div className="flex items-center space-x-3">
              {/* Only show "Start Assessment" for Athlete role */}
              {!isCoach && (
                <button
                  onClick={() => setView('assessment')}
                  className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold px-4 py-2 rounded-lg shadow-md hover:shadow-cyan-500/20 transition flex items-center space-x-1.5"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 4v16m8-8H4"/></svg>
                  <span>Start Assessment</span>
                </button>
              )}

              {/* User Identity Pill */}
              <div 
                onClick={() => setView(isCoach ? 'coach_dashboard' : 'dashboard')}
                className="flex items-center space-x-2 pl-2 border-l border-slate-700 cursor-pointer"
              >
                <div className={`w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs font-mono ${
                  isCoach 
                    ? 'bg-purple-950 border-purple-500/50 text-purple-300' 
                    : 'bg-slate-800 border-cyan-500/40 text-cyan-400'
                }`}>
                  {user.name?.charAt(0) || (isCoach ? 'C' : 'A')}
                </div>
                <div className="hidden lg:block text-left">
                  <span className="block text-xs font-semibold text-white leading-tight">{user.name}</span>
                  <span className={`block text-[10px] font-mono uppercase ${isCoach ? 'text-purple-400' : 'text-cyan-400'}`}>
                    {isCoach ? (user.coach_role || 'Scout') : 'Athlete'}
                  </span>
                </div>
              </div>

              <button
                onClick={onLogout}
                title="Logout"
                className="text-slate-400 hover:text-rose-400 p-1.5 rounded-md hover:bg-slate-800 transition"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/></svg>
              </button>
            </div>
          ) : (
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setView('login')}
                className="text-xs font-medium text-slate-300 hover:text-white px-3 py-2 rounded-md hover:bg-slate-800 transition"
              >
                Sign In
              </button>
              <button
                onClick={() => setView('register')}
                className="bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold px-4 py-2 rounded-lg shadow-md hover:shadow-cyan-500/20 transition"
              >
                Get Started
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
