import React, { useState, useEffect } from 'react';
import Navbar from './components/Navbar';
import Footer from './components/Footer';
import LandingPage from './pages/LandingPage';
import AbilitiesPage from './pages/AbilitiesPage';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import CoachDashboardPage from './pages/CoachDashboardPage';
import AssessmentPage from './pages/AssessmentPage';
import ProfilePage from './pages/ProfilePage';
import api, { getAuthToken, setAuthToken } from './services/api';

export default function App() {
  const [currentView, setCurrentView] = useState('landing');
  const [user, setUser] = useState(null);
  const [selectedAssessment, setSelectedAssessment] = useState(null);
  const [authChecking, setAuthChecking] = useState(true);

  // Check auth session on mount
  useEffect(() => {
    checkCurrentUser();
  }, []);

  const checkCurrentUser = async () => {
    const token = getAuthToken();
    if (!token) {
      setAuthChecking(false);
      return;
    }

    try {
      const res = await api.getProfile();
      if (res.user) {
        setUser(res.user);
      }
    } catch (err) {
      console.warn('Session expired or invalid:', err);
      setAuthToken(null);
      setUser(null);
    } finally {
      setAuthChecking(false);
    }
  };

  const handleLogout = () => {
    setAuthToken(null);
    setUser(null);
    setSelectedAssessment(null);
    setCurrentView('landing');
  };

  const handleAssessmentComplete = (assessment) => {
    setSelectedAssessment(assessment);
    setCurrentView('profile');
  };

  const handleAuthSuccess = (authenticatedUser) => {
    setUser(authenticatedUser);
    if (authenticatedUser.role === 'coach') {
      setCurrentView('coach_dashboard');
    } else {
      setCurrentView('dashboard');
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Role-enforced view router
  const navigateTo = (view, assessment = null) => {
    if (assessment) {
      setSelectedAssessment(assessment);
    }

    // Role-based route protection
    if (view === 'coach_dashboard') {
      if (!user || user.role !== 'coach') {
        setCurrentView('login');
        return;
      }
    }

    if (view === 'assessment') {
      if (user?.role === 'coach') {
        alert('Coaches and Scouts cannot submit athlete physical assessments.');
        setCurrentView('coach_dashboard');
        return;
      }
      if (!user) {
        setCurrentView('register');
        return;
      }
    }

    if (view === 'dashboard') {
      if (user?.role === 'coach') {
        setCurrentView('coach_dashboard');
        return;
      }
      if (!user) {
        setCurrentView('login');
        return;
      }
    }

    setCurrentView(view);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="min-h-screen bg-radar-bg text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950">
      <Navbar
        currentView={currentView}
        setView={navigateTo}
        user={user}
        onLogout={handleLogout}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {authChecking ? (
          <div className="p-20 text-center text-slate-400 font-mono text-sm animate-pulse">
            Initializing Apex Radar environment...
          </div>
        ) : (
          <>
            {currentView === 'landing' && (
              <LandingPage setView={navigateTo} user={user} />
            )}

            {currentView === 'abilities' && (
              <AbilitiesPage setView={navigateTo} user={user} />
            )}

            {currentView === 'login' && (
              <LoginPage
                setView={navigateTo}
                onAuthSuccess={handleAuthSuccess}
              />
            )}

            {currentView === 'register' && (
              <RegisterPage
                setView={navigateTo}
                onAuthSuccess={handleAuthSuccess}
              />
            )}

            {currentView === 'dashboard' && (
              <DashboardPage
                user={user}
                setView={navigateTo}
                onSelectAssessment={(assessment) => {
                  setSelectedAssessment(assessment);
                }}
              />
            )}

            {currentView === 'coach_dashboard' && (
              <CoachDashboardPage
                user={user}
                setView={navigateTo}
                onSelectAthleteProfile={(assessment) => {
                  setSelectedAssessment(assessment);
                }}
              />
            )}

            {currentView === 'assessment' && (
              <AssessmentPage
                setView={navigateTo}
                onAssessmentComplete={handleAssessmentComplete}
              />
            )}

            {currentView === 'profile' && (
              <ProfilePage
                assessment={selectedAssessment}
                setView={navigateTo}
                currentUser={user}
              />
            )}
          </>
        )}
      </main>

      <Footer setView={navigateTo} />
    </div>
  );
}
