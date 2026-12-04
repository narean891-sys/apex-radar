/**
 * Apex Radar API Service Layer
 * Clean REST client interfacing with the Flask backend.
 * Supports Athlete, Coach/Scout, Live Camera, and Recorded Video MediaPipe verification.
 */

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Retrieve auth token from localStorage
export const getAuthToken = () => {
  return localStorage.getItem('apex_radar_token');
};

// Set auth token
export const setAuthToken = (token) => {
  if (token) {
    localStorage.setItem('apex_radar_token', token);
  } else {
    localStorage.removeItem('apex_radar_token');
  }
};

// Generic fetch wrapper with headers and error handling
async function request(endpoint, options = {}) {
  const token = getAuthToken();
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { 'Authorization': `Bearer ${token}` } : {}),
    ...options.headers,
  };

  const config = {
    ...options,
    headers,
  };

  try {
    const response = await fetch(`${API_BASE_URL}${endpoint}`, config);
    const data = await response.json();

    if (!response.ok) {
      const error = new Error(data.error || data.message || (data.details ? data.details.join(', ') : 'API request failed'));
      error.status = response.status;
      error.data = data;
      throw error;
    }

    return data;
  } catch (err) {
    console.error(`API Error on ${endpoint}:`, err);
    throw err;
  }
}

export const api = {
  // Health & System
  getHealth: () => request('/health'),

  // Authentication (Dual Role)
  register: (registrationData) => request('/auth/register', {
    method: 'POST',
    body: JSON.stringify(registrationData),
  }),

  login: (credentials) => request('/auth/login', {
    method: 'POST',
    body: JSON.stringify(credentials),
  }),

  getProfile: () => request('/auth/me'),

  // Athlete Assessment & Scores
  submitAssessment: (assessmentData) => request('/assessments', {
    method: 'POST',
    body: JSON.stringify(assessmentData),
  }),

  verifyCameraMovement: (cameraData) => request('/assessments/camera-verify', {
    method: 'POST',
    body: JSON.stringify(cameraData),
  }),

  verifyVideoAssessment: (videoData) => request('/assessments/video-verify', {
    method: 'POST',
    body: JSON.stringify(videoData),
  }),

  getAthleteAssessments: () => request('/assessments'),

  getAssessmentById: (id) => request(`/assessments/${id}`),

  // AI & Recommendations
  getAnalysis: (assessmentId) => request(`/ai/analyze/${assessmentId}`),

  // Coach & Scout Operations
  getScoutedAthletes: (params = {}) => {
    const query = new URLSearchParams();
    Object.keys(params).forEach(key => {
      if (params[key] !== undefined && params[key] !== '' && params[key] !== null) {
        query.append(key, params[key]);
      }
    });
    const qs = query.toString() ? `?${query.toString()}` : '';
    return request(`/coach/athletes${qs}`);
  },

  getScoutedAthleteById: (athleteId) => request(`/coach/athletes/${athleteId}`),

  toggleShortlist: (athleteId) => request(`/coach/shortlist/${athleteId}`, {
    method: 'POST'
  }),

  getShortlist: () => request('/coach/shortlist'),

  connectAthlete: (athleteId, connectionData) => request(`/coach/connect/${athleteId}`, {
    method: 'POST',
    body: JSON.stringify(connectionData)
  }),

  getCoachConnections: () => request('/coach/connections'),
};

export default api;
