/**
 * Apex Radar — Client Controller & Reactive View Renderer
 * Dual-Role Architecture: Athlete & Coach/Scout
 * MediaPipe Pose Computer-Vision Assessment:
 *   1. Live Camera Assessment
 *   2. Video Upload & Local Frame-by-Frame AI Verification
 *   3. Manual Assessment Entry
 * Talent is everywhere. Opportunities aren't.
 */

const API_BASE = window.location.origin.includes('localhost:5173') 
  ? 'http://localhost:5000/api' 
  : '/api';

let state = {
  user: null,
  currentView: 'landing',
  currentStep: 0,
  registrationRole: 'athlete', // 'athlete' | 'coach'
  assessmentMode: 'camera', // 'camera' | 'video' | 'manual'
  measurements: {
    sprint_30m: '',
    broad_jump: '',
    shuttle_run: '',
    reaction_time: '',
    sit_and_reach: '',
    endurance_run: '',
    balance_test: '',
    coordination_drill: ''
  },
  cameraAssessmentData: null,
  videoAssessmentData: null,
  // Live Camera State
  cameraState: {
    stream: null,
    pose: null,
    animId: null,
    poseDetected: false,
    testState: 'ready', // 'ready' | 'countdown' | 'in_progress' | 'completed'
    countdown: 3,
    elapsedSeconds: 0,
    timerId: null,
    currentAngle: 180,
    movementStage: 'standing',
    reps: 0,
    bestDepthAngle: null,
    repAngles: [],
    minAngleInCurrentRep: 180,
    depthAchieved: false,
    error: null,
    loading: false,
    repFlash: false
  },
  // Video Upload & Analysis State
  videoState: {
    file: null,
    url: null,
    duration: 0,
    selectedTest: 'vertical_jump', // 'vertical_jump' | 'squat_movement'
    verificationState: 'PENDING', // 'PENDING' | 'ANALYZING' | 'VERIFIED' | 'FAILED'
    progressPercent: 0,
    statusText: '',
    failureReason: '',
    analysisResult: null,
    isPlaying: false
  },
  activeAssessment: null,
  assessments: [],
  // Coach state
  coachTab: 'discovery', // 'discovery' | 'shortlist' | 'connections'
  scoutedAthletes: [],
  shortlistedAthletes: [],
  coachConnections: [],
  coachFilters: {
    search: '',
    sport: '',
    sort_by: 'overall',
    order: 'desc',
    min_overall: 0,
    min_speed: 0,
    min_power: 0,
    min_agility: 0,
    min_endurance: 0,
    showAdvanced: false
  },
  connectingAthlete: null,
  loading: false,
  error: null
};

// Assessment battery definition
const TESTS = [
  { id: 'sprint_30m', name: '30m Sprint', attribute: 'Speed', unit: 'seconds (s)', min: 2.5, max: 15.0, step: '0.01', placeholder: '4.15', measures: 'Maximal linear acceleration, ground reaction force, and peak velocity.', instructions: 'From a stationary 2-point stance behind the starting line, accelerate at 100% effort through the 30-meter timing gate. Record the time in seconds.', benchmark: 'Elite: ~3.7s | Solid: ~4.3s | Average: ~4.9s' },
  { id: 'broad_jump', name: 'Standing Broad Jump', attribute: 'Explosive Power', unit: 'centimeters (cm)', min: 30, max: 420, step: '1', placeholder: '265', measures: 'Lower-body horizontal explosive force, hip extension, and aerial impulse.', instructions: 'Stand behind the line with feet shoulder-width apart. Swing arms and explode forward into a two-footed landing. Measure distance from the start line to the back of the rear heel.', benchmark: 'Elite: 290+ cm | Solid: ~240 cm | Average: ~195 cm' },
  { id: 'shuttle_run', name: 'Shuttle Run / T-Test', attribute: 'Agility', unit: 'seconds (s)', min: 3.5, max: 25.0, step: '0.01', placeholder: '4.80', measures: 'Deceleration capacity, lateral re-acceleration, and multi-directional changes.', instructions: 'Sprint 10m forward, touch the line with your hand, turn 180 degrees and sprint back to the origin. Repeat for the prescribed shuttle cycle. Record total elapsed time.', benchmark: 'Elite: ~4.2s | Solid: ~5.0s | Average: ~5.8s' },
  { id: 'reaction_time', name: 'Reaction Time Test', attribute: 'Reaction Time', unit: 'milliseconds (ms)', min: 90, max: 1200, step: '1', placeholder: '210', measures: 'Afferent visual sensory perception and motor response latency.', instructions: 'Using a standardized visual or audio trigger reaction timer (or ruler drop test converted to latency), record the athlete’s response latency in milliseconds.', benchmark: 'Elite: ~160ms | Solid: ~220ms | Average: ~290ms' },
  { id: 'sit_and_reach', name: 'Sit-and-Reach Test', attribute: 'Flexibility', unit: 'centimeters (cm)', min: -30, max: 60, step: '0.5', placeholder: '22', measures: 'Posterior chain mobility, lumbar spine compliance, and hamstring flexibility.', instructions: 'Sit on the floor with legs extended flat against the test box. Reach forward smoothly with both hands as far as possible along the measuring scale and hold for 2 seconds.', benchmark: 'Elite: 32+ cm | Solid: ~20 cm | Average: ~8 cm' },
  { id: 'endurance_run', name: 'Timed Standard Run', attribute: 'Endurance', unit: 'meters (m)', min: 200, max: 6000, step: '10', placeholder: '2700', measures: 'Aerobic power, VO2 max capacity, and cardiovascular muscular stamina.', instructions: 'Complete the standardized 12-minute Cooper run or equivalent multi-stage shuttle run on a measured track. Record the total distance covered in meters.', benchmark: 'Elite: 3400+ m | Solid: ~2700 m | Average: ~2100 m' },
  { id: 'balance_test', name: 'Single-Leg Balance (Stork)', attribute: 'Balance', unit: 'seconds (s)', min: 1, max: 240, step: '1', placeholder: '45', measures: 'Vestibular equilibrium, static posture control, and joint proprioception.', instructions: 'Stand on the dominant leg with the non-supporting foot resting against the inside knee of the supporting leg. Place hands on hips. Lift the heel and maintain balance without touching the floor.', benchmark: 'Elite: 60+ s | Solid: ~42 s | Average: ~25 s' },
  { id: 'coordination_drill', name: 'Coordination Drill', attribute: 'Coordination', unit: 'repetitions', min: 0, max: 150, step: '1', placeholder: '34', measures: 'Sensorimotor hand-eye/foot-eye synchrony and repetitive motor dexterity.', instructions: 'Perform the standard 30-second alternate hand wall toss or obstacle cone agility cadence drill. Record the number of completed successful repetitions.', benchmark: 'Elite: 45+ reps | Solid: ~34 reps | Average: ~22 reps' }
];

// Token Helpers
function getAuthToken() { return localStorage.getItem('apex_radar_token'); }
function setAuthToken(token) {
  if (token) localStorage.setItem('apex_radar_token', token);
  else localStorage.removeItem('apex_radar_token');
}

// API Helper
async function apiCall(endpoint, method = 'GET', data = null) {
  const token = getAuthToken();
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  
  const options = { method, headers };
  if (data) options.body = JSON.stringify(data);

  const res = await fetch(`${API_BASE}${endpoint}`, options);
  const json = await res.json().catch(() => ({}));
  if (!res.ok) {
    const errorMsg = json.error || json.message || (json.details ? json.details.join(', ') : 'Request failed');
    throw new Error(errorMsg);
  }
  return json;
}

// Global Navigator
function navigateTo(view, assessment = null) {
  if (state.currentView === 'assessment' && view !== 'assessment') {
    cleanupCameraResources();
  }

  const isCoach = state.user?.role === 'coach';

  if (view === 'coach_dashboard' && !isCoach) {
    navigateTo(state.user ? 'dashboard' : 'login');
    return;
  }
  if (view === 'assessment' && isCoach) {
    alert('Coaches and Scouts cannot take athlete physical assessments.');
    navigateTo('coach_dashboard');
    return;
  }
  if (view === 'dashboard' && isCoach) {
    navigateTo('coach_dashboard');
    return;
  }

  state.currentView = view;
  state.error = null;
  if (assessment) state.activeAssessment = assessment;
  window.scrollTo({ top: 0, behavior: 'smooth' });
  updateNavState();
  renderApp();
}

function updateNavState() {
  const loggedInDiv = document.getElementById('auth-logged-in');
  const loggedOutDiv = document.getElementById('auth-logged-out');
  const dashboardLink = document.getElementById('nav-dashboard');
  const isCoach = state.user?.role === 'coach';

  if (state.user) {
    loggedInDiv.classList.remove('hidden');
    loggedOutDiv.classList.add('hidden');
    dashboardLink.classList.remove('hidden');
    
    dashboardLink.innerText = isCoach ? 'Talent Discovery' : 'Athlete Dashboard';
    dashboardLink.onclick = () => navigateTo(isCoach ? 'coach_dashboard' : 'dashboard');

    const avatar = document.getElementById('user-avatar');
    avatar.innerText = state.user.name?.charAt(0) || (isCoach ? 'C' : 'A');
    avatar.className = `w-8 h-8 rounded-full border flex items-center justify-center font-bold text-xs font-mono ${
      isCoach ? 'bg-purple-950 border-purple-500/50 text-purple-300' : 'bg-slate-800 border-cyan-500/40 text-cyan-400'
    }`;

    document.getElementById('user-display-name').innerText = state.user.name || 'User';
    const roleBadge = document.getElementById('user-role-badge');
    if (roleBadge) {
      roleBadge.innerText = isCoach ? (state.user.coach_role || 'Scout') : 'Athlete';
      roleBadge.className = `block text-[10px] font-mono uppercase ${isCoach ? 'text-purple-400' : 'text-cyan-400'}`;
    }

    const startAssessBtn = document.getElementById('nav-start-assessment-btn');
    if (startAssessBtn) {
      if (isCoach) startAssessBtn.classList.add('hidden');
      else startAssessBtn.classList.remove('hidden');
    }
  } else {
    loggedInDiv.classList.add('hidden');
    loggedOutDiv.classList.remove('hidden');
    dashboardLink.classList.add('hidden');
  }

  ['landing', 'abilities'].forEach(v => {
    const el = document.getElementById(`nav-${v}`);
    if (el) {
      el.className = state.currentView === v ? 'text-cyan-400 font-bold transition' : 'text-slate-300 hover:text-white transition';
    }
  });
}

function handleLogout() {
  cleanupCameraResources();
  setAuthToken(null);
  state.user = null;
  state.activeAssessment = null;
  navigateTo('landing');
}

// -------------------------------------------------------------
// RADAR CHART GENERATOR (SVG)
// -------------------------------------------------------------
function renderRadarChartSVG(scores, size = 380) {
  const dims = [
    { key: 'speed', label: 'Speed' },
    { key: 'explosive_power', label: 'Power' },
    { key: 'agility', label: 'Agility' },
    { key: 'reaction_time', label: 'Reaction' },
    { key: 'flexibility', label: 'Flexibility' },
    { key: 'endurance', label: 'Endurance' },
    { key: 'balance', label: 'Balance' },
    { key: 'coordination', label: 'Coordination' }
  ];

  const center = size / 2;
  const radius = (size / 2) - 50;
  const numAxes = dims.length;
  const angleStep = (2 * Math.PI) / numAxes;

  const getCoord = (angle, dist) => ({
    x: center + (dist * Math.sin(angle)),
    y: center - (dist * Math.cos(angle))
  });

  const levels = [0.25, 0.50, 0.75, 1.0];
  let ringsHtml = levels.map(lvl => {
    const pts = dims.map((_, i) => {
      const c = getCoord(i * angleStep, radius * lvl);
      return `${c.x},${c.y}`;
    }).join(' ');
    return `
      <polygon points="${pts}" fill="none" stroke="#1E293B" stroke-width="${lvl === 1.0 ? '1.5' : '1'}" stroke-dasharray="${lvl === 1.0 ? 'none' : '3,3'}" />
      <text x="${center + 5}" y="${center - (radius * lvl) + 4}" fill="#475569" font-size="10" font-family="monospace">${Math.round(lvl * 100)}</text>
    `;
  }).join('');

  let spokesHtml = dims.map((dim, i) => {
    const angle = i * angleStep;
    const outer = getCoord(angle, radius);
    const labelPos = getCoord(angle, radius + 25);
    const score = scores[dim.key] || 0;
    return `
      <line x1="${center}" y1="${center}" x2="${outer.x}" y2="${outer.y}" stroke="#1E293B" stroke-width="1" />
      <text x="${labelPos.x}" y="${labelPos.y}" text-anchor="middle" dominant-baseline="central" fill="#94A3B8" font-size="11" font-weight="600">${dim.label}</text>
      <text x="${labelPos.x}" y="${labelPos.y + 12}" text-anchor="middle" dominant-baseline="central" fill="#06B6D4" font-size="10" font-weight="700" font-family="monospace">${score}</text>
    `;
  }).join('');

  const pts = dims.map((dim, i) => {
    const val = Math.max(5, Math.min(100, scores[dim.key] || 50));
    const dist = (val / 100) * radius;
    return getCoord(i * angleStep, dist);
  });
  const polygonPoints = pts.map(p => `${p.x},${p.y}`).join(' ');

  let circlesHtml = pts.map(p => `<circle cx="${p.x}" cy="${p.y}" r="4" fill="#10B981" stroke="#0A0E17" stroke-width="2" />`).join('');

  return `
    <svg width="${size}" height="${size}" class="overflow-visible select-none max-w-full h-auto">
      <defs>
        <linearGradient id="rGrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#06B6D4" stop-opacity="0.45" />
          <stop offset="100%" stop-color="#10B981" stop-opacity="0.20" />
        </linearGradient>
      </defs>
      ${ringsHtml}
      ${spokesHtml}
      <polygon points="${polygonPoints}" fill="url(#rGrad)" stroke="#06B6D4" stroke-width="2.5" />
      ${circlesHtml}
      <circle cx="${center}" cy="${center}" r="3" fill="#06B6D4" />
    </svg>
  `;
}

// -------------------------------------------------------------
// LIVE CAMERA MEDIAPIPE POSE ENGINE
// -------------------------------------------------------------

function calculateKneeAngle(a, b, c) {
  const v1 = { x: a.x - b.x, y: a.y - b.y };
  const v2 = { x: c.x - b.x, y: c.y - b.y };
  const dot = v1.x * v2.x + v1.y * v2.y;
  const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
  const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);
  if (mag1 === 0 || mag2 === 0) return 180;
  const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
  return (Math.acos(cosTheta) * 180) / Math.PI;
}

function cleanupCameraResources() {
  const cs = state.cameraState;
  if (cs.animId) {
    cancelAnimationFrame(cs.animId);
    cs.animId = null;
  }
  if (cs.timerId) {
    clearInterval(cs.timerId);
    cs.timerId = null;
  }
  if (cs.stream) {
    cs.stream.getTracks().forEach(t => t.stop());
    cs.stream = null;
  }
  if (cs.pose && cs.pose.close) {
    try { cs.pose.close(); } catch (e) {}
    cs.pose = null;
  }
  cs.poseDetected = false;
  cs.testState = 'ready';
}

async function initMediaPipeCamera() {
  const cs = state.cameraState;
  cs.loading = true;
  cs.error = null;
  renderApp();

  const video = document.getElementById('camera-video');

  // 1. Get Camera Stream
  try {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      throw new Error('Camera access API is not supported on this browser or environment.');
    }

    const stream = await navigator.mediaDevices.getUserMedia({
      video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: 'user' },
      audio: false
    });

    cs.stream = stream;
    if (video) {
      video.srcObject = stream;
      await video.play();
    }
  } catch (err) {
    console.error('Camera access failed:', err);
    cs.loading = false;
    if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
      cs.error = 'Camera permission was denied. Please allow camera permissions in your browser, or choose another method.';
    } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
      cs.error = 'No camera device found on this system. You can choose another method.';
    } else {
      cs.error = err.message || 'Unable to access camera feed. You can choose another method.';
    }
    renderApp();
    return;
  }

  // 2. Load MediaPipe Pose
  try {
    let PoseClass = window.Pose;
    if (!PoseClass) {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('MediaPipe script load timed out.')), 8000);
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js';
        script.crossOrigin = 'anonymous';
        script.onload = () => { clearTimeout(timeout); resolve(); };
        script.onerror = () => { clearTimeout(timeout); reject(new Error('Could not load MediaPipe from CDN.')); };
        document.head.appendChild(script);
      });
      PoseClass = window.Pose;
    }

    if (!PoseClass) {
      throw new Error('MediaPipe Pose library could not be loaded.');
    }

    const pose = new PoseClass({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
    });

    pose.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      enableSegmentation: false,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    pose.onResults(handleMediaPipePoseResults);
    cs.pose = pose;

    let isProcessing = false;
    const processFrame = async () => {
      const v = document.getElementById('camera-video');
      if (v && v.readyState >= 2 && cs.pose) {
        if (!isProcessing) {
          isProcessing = true;
          try {
            await cs.pose.send({ image: v });
          } catch (e) {
            console.warn('Frame processing dropped:', e);
          } finally {
            isProcessing = false;
          }
        }
      }
      if (state.currentView === 'assessment' && state.assessmentMode === 'camera') {
        cs.animId = requestAnimationFrame(processFrame);
      }
    };

    cs.animId = requestAnimationFrame(processFrame);
    cs.loading = false;
    renderApp();
  } catch (err) {
    console.error('MediaPipe initialization failed:', err);
    cs.loading = false;
    cs.error = `MediaPipe Pose error: ${err.message}. You can proceed with video upload or manual input.`;
    renderApp();
  }
}

function handleMediaPipePoseResults(results) {
  const canvas = document.getElementById('camera-canvas');
  const video = document.getElementById('camera-video');
  const cs = state.cameraState;

  if (!canvas || !video) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
  }

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!results.poseLandmarks || results.poseLandmarks.length === 0) {
    if (cs.poseDetected) {
      cs.poseDetected = false;
      updateLiveCameraHUD();
    }
    return;
  }

  if (!cs.poseDetected) {
    cs.poseDetected = true;
    updateLiveCameraHUD();
  }

  const lm = results.poseLandmarks;
  const leftHip = lm[23];
  const rightHip = lm[24];
  const leftKnee = lm[25];
  const rightKnee = lm[26];
  const leftAnkle = lm[27];
  const rightAnkle = lm[28];

  let leftAngle = null;
  let rightAngle = null;

  if (leftHip?.visibility > 0.4 && leftKnee?.visibility > 0.4 && leftAnkle?.visibility > 0.4) {
    leftAngle = calculateKneeAngle(leftHip, leftKnee, leftAnkle);
  }
  if (rightHip?.visibility > 0.4 && rightKnee?.visibility > 0.4 && rightAnkle?.visibility > 0.4) {
    rightAngle = calculateKneeAngle(rightHip, rightKnee, rightAnkle);
  }

  let activeAngle = 180;
  if (leftAngle !== null && rightAngle !== null) {
    activeAngle = (leftAngle + rightAngle) / 2;
  } else if (leftAngle !== null) {
    activeAngle = leftAngle;
  } else if (rightAngle !== null) {
    activeAngle = rightAngle;
  }

  const roundedAngle = Math.round(activeAngle);
  cs.currentAngle = roundedAngle;

  if (cs.testState === 'in_progress') {
    if (activeAngle > 150) {
      if (cs.movementStage === 'ascending' && cs.depthAchieved) {
        cs.reps += 1;
        cs.repAngles.push(cs.minAngleInCurrentRep);
        cs.bestDepthAngle = cs.bestDepthAngle === null ? cs.minAngleInCurrentRep : Math.min(cs.bestDepthAngle, cs.minAngleInCurrentRep);
        cs.repFlash = true;
        setTimeout(() => { cs.repFlash = false; updateLiveCameraHUD(); }, 500);
      }
      cs.movementStage = 'standing';
      cs.depthAchieved = false;
      cs.minAngleInCurrentRep = 180;
    }
    else if (activeAngle <= 150 && activeAngle > 105) {
      if (cs.movementStage === 'standing' || cs.movementStage === 'descending') {
        cs.movementStage = 'descending';
      } else if (cs.movementStage === 'deep_squat' || cs.movementStage === 'ascending') {
        cs.movementStage = 'ascending';
      }
    }
    else if (activeAngle <= 105) {
      cs.movementStage = 'deep_squat';
      cs.depthAchieved = true;
      cs.minAngleInCurrentRep = Math.min(cs.minAngleInCurrentRep, roundedAngle);
    }
  }

  updateLiveCameraHUD();
  drawSkeletonOverlay(ctx, lm, canvas.width, canvas.height, roundedAngle, cs.testState === 'in_progress');
}

function updateLiveCameraHUD() {
  const cs = state.cameraState;
  
  const statusEl = document.getElementById('camera-pose-status');
  if (statusEl) {
    if (cs.poseDetected) {
      statusEl.className = 'px-3 py-1.5 rounded-full border text-xs font-mono font-bold flex items-center space-x-2 bg-emerald-500/10 border-emerald-500/40 text-emerald-400 glow-neon';
      statusEl.innerHTML = '<span class="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse"></span><span>Pose Detection: Detected</span>';
    } else {
      statusEl.className = 'px-3 py-1.5 rounded-full border text-xs font-mono font-bold flex items-center space-x-2 bg-amber-500/10 border-amber-500/30 text-amber-400';
      statusEl.innerHTML = '<span class="w-2.5 h-2.5 rounded-full bg-amber-400"></span><span>Pose Detection: Not Detected</span>';
    }
  }

  const angleVal = document.getElementById('hud-angle-val');
  if (angleVal) angleVal.innerText = `${cs.currentAngle}°`;

  const stageBadge = document.getElementById('hud-stage-badge');
  if (stageBadge) {
    if (cs.movementStage === 'deep_squat') {
      stageBadge.className = 'px-3 py-1.5 rounded-xl text-xs font-mono font-bold border backdrop-blur-md uppercase tracking-wider bg-emerald-500/20 border-emerald-400 text-emerald-300';
      stageBadge.innerText = '✓ Full Depth (<105°)';
    } else if (cs.movementStage === 'descending') {
      stageBadge.className = 'px-3 py-1.5 rounded-xl text-xs font-mono font-bold border backdrop-blur-md uppercase tracking-wider bg-cyan-500/20 border-cyan-400 text-cyan-300';
      stageBadge.innerText = '↓ Descending...';
    } else if (cs.movementStage === 'ascending') {
      stageBadge.className = 'px-3 py-1.5 rounded-xl text-xs font-mono font-bold border backdrop-blur-md uppercase tracking-wider bg-cyan-500/20 border-cyan-400 text-cyan-300';
      stageBadge.innerText = '↑ Ascending...';
    } else {
      stageBadge.className = 'px-3 py-1.5 rounded-xl text-xs font-mono font-bold border backdrop-blur-md uppercase tracking-wider bg-slate-900/80 border-slate-700 text-slate-400';
      stageBadge.innerText = '• Standing Ready';
    }
  }

  const repBadge = document.getElementById('hud-rep-count');
  if (repBadge) {
    repBadge.innerText = cs.reps;
    if (cs.repFlash) {
      repBadge.className = 'text-4xl font-black font-mono leading-none text-emerald-400 scale-110';
    } else {
      repBadge.className = 'text-4xl font-black font-mono leading-none text-white';
    }
  }

  const repMetricCard = document.getElementById('card-reps-counted');
  if (repMetricCard) repMetricCard.innerText = cs.reps;

  const depthMetricCard = document.getElementById('card-peak-depth');
  if (depthMetricCard) {
    depthMetricCard.innerText = cs.bestDepthAngle !== null ? `${cs.bestDepthAngle}°` : '—';
  }

  const durationMetricCard = document.getElementById('card-duration');
  if (durationMetricCard) durationMetricCard.innerText = `${cs.elapsedSeconds}s`;

  const startBtn = document.getElementById('btn-camera-start');
  if (startBtn && cs.testState === 'ready') {
    if (cs.poseDetected) {
      startBtn.disabled = false;
      startBtn.className = 'w-full py-3.5 rounded-xl font-extrabold text-sm transition shadow-lg flex items-center justify-center space-x-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 glow-cyan cursor-pointer';
      startBtn.innerText = 'Start Test';
    } else {
      startBtn.disabled = true;
      startBtn.className = 'w-full py-3.5 rounded-xl font-extrabold text-sm transition shadow-lg flex items-center justify-center space-x-2 bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700';
      startBtn.innerText = 'Stand in View to Start';
    }
  }
}

function drawSkeletonOverlay(ctx, landmarks, width, height, kneeAngle, isTesting) {
  const connections = [
    [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
    [11, 23], [12, 24], [23, 24],
    [23, 25], [25, 27], [24, 26], [26, 28]
  ];

  ctx.save();
  ctx.lineWidth = isTesting ? 4 : 3;

  connections.forEach(([i, j]) => {
    const p1 = landmarks[i];
    const p2 = landmarks[j];
    if (p1 && p2 && p1.visibility > 0.4 && p2.visibility > 0.4) {
      const isLeg = (i >= 23 && j >= 23);
      ctx.strokeStyle = isLeg 
        ? (kneeAngle <= 105 ? '#10B981' : '#06B6D4') 
        : 'rgba(6, 182, 212, 0.6)';
      ctx.beginPath();
      ctx.moveTo(p1.x * width, p1.y * height);
      ctx.lineTo(p2.x * width, p2.y * height);
      ctx.stroke();
    }
  });

  landmarks.forEach((p, idx) => {
    if (p.visibility > 0.4) {
      const isKeyJoint = [23, 24, 25, 26, 27, 28].includes(idx);
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, isKeyJoint ? 6 : 3.5, 0, 2 * Math.PI);
      ctx.fillStyle = isKeyJoint 
        ? (kneeAngle <= 105 ? '#10B981' : '#38BDF8')
        : '#FFFFFF';
      ctx.fill();
      ctx.lineWidth = 1.5;
      ctx.strokeStyle = '#0F172A';
      ctx.stroke();
    }
  });

  const targetKnee = landmarks[25] || landmarks[26];
  if (targetKnee && targetKnee.visibility > 0.4) {
    const kx = targetKnee.x * width + 12;
    const ky = targetKnee.y * height;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(kx - 4, ky - 14, 55, 22);
    ctx.strokeStyle = kneeAngle <= 105 ? '#10B981' : '#06B6D4';
    ctx.strokeRect(kx - 4, ky - 14, 55, 22);
    ctx.fillStyle = kneeAngle <= 105 ? '#34D399' : '#38BDF8';
    ctx.font = 'bold 12px monospace';
    ctx.fillText(`${kneeAngle}°`, kx + 4, ky + 2);
  }

  ctx.restore();
}

function startCameraCountdownAndTest() {
  const cs = state.cameraState;
  cs.countdown = 3;
  cs.testState = 'countdown';
  renderApp();

  let count = 3;
  const interval = setInterval(() => {
    count -= 1;
    if (count > 0) {
      cs.countdown = count;
      const countEl = document.getElementById('camera-countdown-number');
      if (countEl) countEl.innerText = count;
    } else {
      clearInterval(interval);
      cs.testState = 'in_progress';
      cs.reps = 0;
      cs.bestDepthAngle = null;
      cs.repAngles = [];
      cs.elapsedSeconds = 0;
      cs.movementStage = 'standing';
      cs.depthAchieved = false;
      cs.minAngleInCurrentRep = 180;

      cs.timerId = setInterval(() => {
        cs.elapsedSeconds += 1;
        updateLiveCameraHUD();
      }, 1000);

      renderApp();
    }
  }, 1000);
}

function stopCameraTest() {
  const cs = state.cameraState;
  if (cs.timerId) {
    clearInterval(cs.timerId);
    cs.timerId = null;
  }
  cs.testState = 'completed';
  renderApp();
}

function retryCameraTest() {
  const cs = state.cameraState;
  if (cs.timerId) {
    clearInterval(cs.timerId);
    cs.timerId = null;
  }
  cs.testState = 'ready';
  cs.reps = 0;
  cs.bestDepthAngle = null;
  cs.repAngles = [];
  cs.elapsedSeconds = 0;
  cs.depthAchieved = false;
  cs.minAngleInCurrentRep = 180;
  renderApp();
}

function applyCameraResultToAssessment() {
  const cs = state.cameraState;
  const avgDepth = cs.repAngles.length > 0 
    ? Math.round(cs.repAngles.reduce((a, b) => a + b, 0) / cs.repAngles.length)
    : (cs.bestDepthAngle || 90);

  state.cameraAssessmentData = {
    verified: true,
    test_name: 'Squat Movement & Depth Assessment',
    reps: cs.reps,
    max_depth_angle: cs.bestDepthAngle !== null ? cs.bestDepthAngle : 90,
    avg_depth_angle: avgDepth,
    movement_metric: `${cs.reps} verified reps (${cs.bestDepthAngle || 90}° peak depth)`,
    verificationMethod: 'mediapipe_camera',
    duration_seconds: cs.elapsedSeconds
  };
  state.videoAssessmentData = null; // Live camera takes precedence

  state.measurements.coordination_drill = String(cs.reps || 24);

  // Fill benchmarks for remaining tests
  state.measurements.sprint_30m = state.measurements.sprint_30m || '4.15';
  state.measurements.broad_jump = state.measurements.broad_jump || '260';
  state.measurements.shuttle_run = state.measurements.shuttle_run || '4.80';
  state.measurements.reaction_time = state.measurements.reaction_time || '210';
  state.measurements.sit_and_reach = state.measurements.sit_and_reach || '22';
  state.measurements.endurance_run = state.measurements.endurance_run || '2700';
  state.measurements.balance_test = state.measurements.balance_test || '45';

  cleanupCameraResources();
  state.assessmentMode = 'manual';
  state.currentStep = TESTS.length;
  renderApp();
}

// -------------------------------------------------------------
// VIDEO UPLOAD & BROWSER MEDIAPIPE ANALYSIS
// -------------------------------------------------------------

function handleVideoFileSelect(event) {
  const file = event.target.files?.[0];
  if (!file) return;

  const validTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'];
  if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|webm|mov|m4v)$/i)) {
    alert('Please upload a supported video format: MP4, WebM, or MOV.');
    return;
  }

  if (state.videoState.url) {
    URL.revokeObjectURL(state.videoState.url);
  }

  const url = URL.createObjectURL(file);
  state.videoState.file = file;
  state.videoState.url = url;
  state.videoState.verificationState = 'PENDING';
  state.videoState.analysisResult = null;
  state.videoState.failureReason = '';
  state.videoState.progressPercent = 0;
  renderApp();
}

function handleVideoRemove() {
  if (state.videoState.url) {
    URL.revokeObjectURL(state.videoState.url);
  }
  state.videoState.file = null;
  state.videoState.url = null;
  state.videoState.verificationState = 'PENDING';
  state.videoState.analysisResult = null;
  state.videoState.failureReason = '';
  state.videoState.progressPercent = 0;
  renderApp();
}

function setVideoSelectedTest(test) {
  state.videoState.selectedTest = test;
  renderApp();
}

async function handleAnalyzeVideoClient() {
  const vs = state.videoState;
  const video = document.getElementById('uploaded-video-el');
  const canvas = document.getElementById('uploaded-video-canvas');

  if (!video || !vs.file) return;

  vs.verificationState = 'ANALYZING';
  vs.progressPercent = 5;
  vs.statusText = 'Loading MediaPipe Pose models in browser...';
  renderApp();

  let PoseClass = window.Pose;
  if (!PoseClass) {
    try {
      await new Promise((resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('MediaPipe script load timed out.')), 8000);
        const script = document.createElement('script');
        script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js';
        script.crossOrigin = 'anonymous';
        script.onload = () => { clearTimeout(timeout); resolve(); };
        script.onerror = () => { clearTimeout(timeout); reject(new Error('Failed to load MediaPipe from CDN.')); };
        document.head.appendChild(script);
      });
      PoseClass = window.Pose;
    } catch (e) {
      vs.verificationState = 'FAILED';
      vs.failureReason = 'MediaPipe library could not be loaded. Please try live camera or manual input.';
      renderApp();
      return;
    }
  }

  const pose = new PoseClass({
    locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
  });

  pose.setOptions({
    modelComplexity: 1,
    smoothLandmarks: true,
    minDetectionConfidence: 0.5,
    minTrackingConfidence: 0.5
  });

  const framesData = [];
  let detectedCount = 0;
  let totalSampled = 0;
  let currentLandmarks = null;

  pose.onResults((res) => {
    if (res.poseLandmarks && res.poseLandmarks.length > 0) {
      detectedCount++;
      currentLandmarks = res.poseLandmarks;
    } else {
      currentLandmarks = null;
    }
  });

  try {
    vs.statusText = 'Processing video frame by frame for biomechanical landmarks...';
    renderApp();

    video.pause();
    video.currentTime = 0;

    const stepSeconds = 0.05; // 20 fps sampling
    const maxDur = Math.min(video.duration || 10, 30);
    let curTime = 0;

    const ctx = canvas ? canvas.getContext('2d') : null;

    while (curTime < maxDur) {
      video.currentTime = curTime;
      await new Promise((resolve) => {
        const onSeeked = () => {
          video.removeEventListener('seeked', onSeeked);
          resolve();
        };
        video.addEventListener('seeked', onSeeked);
      });

      await pose.send({ image: video });
      totalSampled++;

      if (currentLandmarks) {
        const lm = currentLandmarks;
        const leftHip = lm[23];
        const rightHip = lm[24];
        const leftKnee = lm[25];
        const rightKnee = lm[26];
        const leftAnkle = lm[27];
        const rightAnkle = lm[28];

        const avgHipY = (leftHip && rightHip) ? (leftHip.y + rightHip.y) / 2 : (leftHip?.y || rightHip?.y || null);
        const avgAnkleY = (leftAnkle && rightAnkle) ? (leftAnkle.y + rightAnkle.y) / 2 : (leftAnkle?.y || rightAnkle?.y || null);

        let kneeAngle = 180;
        if (leftHip && leftKnee && leftAnkle) {
          kneeAngle = calculateKneeAngle(leftHip, leftKnee, leftAnkle);
        } else if (rightHip && rightKnee && rightAnkle) {
          kneeAngle = calculateKneeAngle(rightHip, rightKnee, rightAnkle);
        }

        framesData.push({
          time: curTime,
          hipY: avgHipY,
          ankleY: avgAnkleY,
          kneeAngle: kneeAngle
        });

        if (ctx && canvas) {
          if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
            canvas.width = video.videoWidth;
            canvas.height = video.videoHeight;
          }
          ctx.clearRect(0, 0, canvas.width, canvas.height);
          drawSkeletonOverlay(ctx, lm, canvas.width, canvas.height, Math.round(kneeAngle), false);
        }
      }

      curTime += stepSeconds;
      vs.progressPercent = Math.min(90, Math.round((curTime / maxDur) * 90));
      const progEl = document.getElementById('video-analysis-progressbar');
      if (progEl) progEl.style.width = `${vs.progressPercent}%`;
    }

    vs.statusText = 'Verifying physical movement and calculating performance scores...';
    vs.progressPercent = 95;
    renderApp();

    const visibilityRatio = totalSampled > 0 ? (detectedCount / totalSampled) : 0;
    if (visibilityRatio < 0.20 || framesData.length < 5) {
      vs.verificationState = 'FAILED';
      vs.failureReason = 'Athlete was not clearly visible in the video. Please ensure full-body view (head to feet) and sufficient lighting.';
      renderApp();
      return;
    }

    if (vs.selectedTest === 'vertical_jump') {
      const initialFrames = framesData.slice(0, Math.max(3, Math.floor(framesData.length * 0.25)));
      const validHips = initialFrames.map(f => f.hipY).filter(y => y !== null);
      if (validHips.length === 0) {
        vs.verificationState = 'FAILED';
        vs.failureReason = 'Could not establish standing baseline position. Athlete must start standing upright.';
        renderApp();
        return;
      }

      const baselineHipY = validHips.reduce((a, b) => a + b, 0) / validHips.length;
      let minHipY = baselineHipY;
      framesData.forEach(f => {
        if (f.hipY !== null && f.hipY < minHipY) minHipY = f.hipY;
      });

      const verticalDisplacement = baselineHipY - minHipY;
      if (verticalDisplacement < 0.05) {
        vs.verificationState = 'FAILED';
        vs.failureReason = 'No explosive vertical jump movement was detected. Please ensure the athlete jumps upward and lands in frame.';
        renderApp();
        return;
      }

      const flightThreshold = baselineHipY - 0.03;
      const flightFrames = framesData.filter(f => f.hipY !== null && f.hipY < flightThreshold);
      let flightTime = 0.48;
      if (flightFrames.length >= 2) {
        flightTime = Math.max(0.25, Math.min(0.85, flightFrames[flightFrames.length - 1].time - flightFrames[0].time));
      }

      const hFlight = 122.625 * Math.pow(flightTime, 2);
      const hDisp = verticalDisplacement * 300.0;
      const jumpHeightCm = Math.round(Math.max(15, Math.min(85, (hFlight * 0.6 + hDisp * 0.4))));
      const confidence = Math.min(0.96, Math.max(0.72, visibilityRatio * 0.95));

      const verifyRes = await apiCall('/assessments/video-verify', 'POST', {
        test: 'vertical_jump',
        test_name: 'Vertical Jump Assessment',
        result: jumpHeightCm,
        unit: 'cm',
        confidence: confidence,
        video_filename: vs.file.name,
        flight_time_seconds: parseFloat(flightTime.toFixed(2))
      });

      vs.analysisResult = verifyRes.video_result;
      vs.verificationState = 'VERIFIED';
      vs.progressPercent = 100;
      renderApp();

    } else {
      // Squat
      let reps = 0;
      let inSquat = false;
      framesData.forEach(f => {
        if (f.kneeAngle < 105) {
          inSquat = true;
        } else if (f.kneeAngle > 150 && inSquat) {
          reps += 1;
          inSquat = false;
        }
      });

      if (reps === 0) {
        vs.verificationState = 'FAILED';
        vs.failureReason = 'No completed squat repetitions (< 105° knee flexion) were detected in this video.';
        renderApp();
        return;
      }

      const confidence = Math.min(0.95, Math.max(0.75, visibilityRatio * 0.95));
      const verifyRes = await apiCall('/assessments/video-verify', 'POST', {
        test: 'squat_movement',
        test_name: 'Squat Movement & Depth Assessment',
        result: reps,
        unit: 'reps',
        confidence: confidence,
        video_filename: vs.file.name
      });

      vs.analysisResult = verifyRes.video_result;
      vs.verificationState = 'VERIFIED';
      vs.progressPercent = 100;
      renderApp();
    }

  } catch (err) {
    console.error('Video analysis failed:', err);
    vs.verificationState = 'FAILED';
    vs.failureReason = err.message || 'Video analysis failed.';
    renderApp();
  }
}

function applyVideoResultToAssessment() {
  const vs = state.videoState;
  if (!vs.analysisResult) return;

  state.videoAssessmentData = vs.analysisResult;
  state.cameraAssessmentData = null; // Video takes precedence

  if (vs.analysisResult.test === 'vertical_jump') {
    const equivBroadJump = Math.round(100.0 + (vs.analysisResult.result * 2.8));
    state.measurements.broad_jump = String(equivBroadJump);
  } else {
    state.measurements.coordination_drill = String(vs.analysisResult.result);
  }

  // Fill benchmarks for remaining tests
  state.measurements.sprint_30m = state.measurements.sprint_30m || '4.15';
  state.measurements.broad_jump = state.measurements.broad_jump || '260';
  state.measurements.shuttle_run = state.measurements.shuttle_run || '4.80';
  state.measurements.reaction_time = state.measurements.reaction_time || '210';
  state.measurements.sit_and_reach = state.measurements.sit_and_reach || '22';
  state.measurements.endurance_run = state.measurements.endurance_run || '2700';
  state.measurements.balance_test = state.measurements.balance_test || '45';
  state.measurements.coordination_drill = state.measurements.coordination_drill || '32';

  state.assessmentMode = 'manual';
  state.currentStep = TESTS.length;
  renderApp();
}

function switchAssessmentMode(mode) {
  if (mode === 'manual' || mode === 'video') {
    cleanupCameraResources();
  }
  state.assessmentMode = mode;
  renderApp();
}

// -------------------------------------------------------------
// RENDERERS
// -------------------------------------------------------------

function renderLanding() {
  const sampleScores = { speed: 88, explosive_power: 92, agility: 78, reaction_time: 84, flexibility: 68, endurance: 81, balance: 75, coordination: 82 };
  const isCoach = state.user?.role === 'coach';

  return `
    <div class="space-y-20">
      <!-- Hero -->
      <section class="relative overflow-hidden rounded-3xl border border-radar-cardBorder bg-gradient-to-br from-slate-900 via-radar-card to-slate-950 p-8 sm:p-14 shadow-2xl radar-grid">
        <div class="max-w-3xl space-y-6 relative z-10">
          <div class="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-cyan-500/10 border border-cyan-500/30 text-cyan-400 text-xs font-mono font-semibold uppercase tracking-wider">
            <span>Apex Radar</span>
            <span>•</span>
            <span>Live Camera & Video Upload CV</span>
          </div>
          <h1 class="text-4xl sm:text-6xl font-black tracking-tight text-white leading-tight">
            Discover Your <br />
            <span class="text-transparent bg-clip-text bg-gradient-to-r from-cyan-400 via-emerald-400 to-teal-300">
              Physical Potential
            </span>
          </h1>
          <p class="text-lg text-slate-300 font-light leading-relaxed max-w-2xl">
            Measure physical abilities with real-time MediaPipe live camera tests or recorded video analysis. Understand true biomechanical strengths. Connect with scouts.
          </p>
          <p class="text-base font-semibold italic text-cyan-300 font-mono">
            "Talent is everywhere. Opportunities aren't."
          </p>
          <div class="pt-4 flex flex-wrap gap-4 items-center">
            ${isCoach ? `
              <button onclick="navigateTo('coach_dashboard')" class="bg-purple-600 hover:bg-purple-500 text-white font-extrabold text-sm px-8 py-4 rounded-xl shadow-xl transition flex items-center space-x-2">
                <span>Open Talent Discovery →</span>
              </button>
            ` : `
              <button onclick="navigateTo('${state.user ? 'assessment' : 'register'}')" class="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-extrabold text-sm px-8 py-4 rounded-xl shadow-xl hover:shadow-cyan-500/30 transition flex items-center space-x-2 glow-cyan">
                <span>Start Physical Assessment</span>
                <svg class="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M14 5l7 7m0 0l-7 7m7-7H3"/></svg>
              </button>
            `}
            <button onclick="navigateTo('abilities')" class="bg-slate-800/80 hover:bg-slate-700/80 text-slate-200 border border-slate-700 font-semibold text-sm px-6 py-4 rounded-xl transition">
              Explore 8 Measured Abilities
            </button>
          </div>
        </div>
      </section>

      <!-- Roles Overview -->
      <section class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div class="p-8 rounded-2xl bg-radar-card border border-cyan-500/30 space-y-3">
          <div class="text-cyan-400 font-mono text-xs uppercase font-bold">For Athletes</div>
          <h3 class="text-xl font-bold text-white">Objective Biometric Profiling & CV Testing</h3>
          <p class="text-xs text-slate-400 leading-relaxed">
            Perform physical tests via Live Camera, Video Upload verification, or Manual stopwatch entry. Receive calibrated 0-100 normalized scores and individual sports matching.
          </p>
          <button onclick="navigateTo('${state.user ? 'dashboard' : 'register'}')" class="text-xs font-bold text-cyan-400 hover:underline pt-2 block">
            Athlete Portal →
          </button>
        </div>

        <div class="p-8 rounded-2xl bg-radar-card border border-purple-500/30 space-y-3">
          <div class="text-purple-400 font-mono text-xs uppercase font-bold">For Coaches & Scouts</div>
          <h3 class="text-xl font-bold text-white">Precision Talent Discovery</h3>
          <p class="text-xs text-slate-400 leading-relaxed">
            Search verified athletes across the nation. Filter by exact physical attributes (e.g. 85+ Speed, 90+ Power), shortlist talent, and dispatch trial inquiries.
          </p>
          <button onclick="navigateTo('${state.user && isCoach ? 'coach_dashboard' : 'register'}')" class="text-xs font-bold text-purple-400 hover:underline pt-2 block">
            Scouting & Recruitment Portal →
          </button>
        </div>
      </section>

      <!-- 3 Methods Showcase -->
      <section class="p-8 sm:p-12 rounded-3xl bg-radar-card border border-radar-cardBorder space-y-6">
        <div class="text-center max-w-2xl mx-auto space-y-2">
          <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider">Universal Testing</span>
          <h2 class="text-3xl font-black text-white">3 Ways to Verify Athletic Potential</h2>
          <p class="text-xs text-slate-400">Choose the methodology best suited to your environment.</p>
        </div>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6 pt-4">
          <div class="p-6 rounded-2xl bg-slate-900 border border-cyan-500/30 space-y-3">
            <div class="text-2xl font-mono text-cyan-400">📷 Live Camera</div>
            <h4 class="font-bold text-white text-base">Real-Time Pose Assessment</h4>
            <p class="text-xs text-slate-400">Perform movements in front of your webcam with live joint angles, depth meter, and automated rep counter.</p>
          </div>
          <div class="p-6 rounded-2xl bg-slate-900 border border-purple-500/30 space-y-3">
            <div class="text-2xl font-mono text-purple-400">🎥 Upload Video</div>
            <h4 class="font-bold text-white text-base">MediaPipe Video Verification</h4>
            <p class="text-xs text-slate-400">Upload recorded jump or squat footage for local browser-side MediaPipe frame analysis and physics flight-time verification.</p>
          </div>
          <div class="p-6 rounded-2xl bg-slate-900 border border-amber-500/30 space-y-3">
            <div class="text-2xl font-mono text-amber-400">✏️ Manual Input</div>
            <h4 class="font-bold text-white text-base">Direct Measurement Wizard</h4>
            <p class="text-xs text-slate-400">Directly enter standard stopwatch and tape measurements across all 8 physical dimensions with instant validation.</p>
          </div>
        </div>
      </section>
    </div>
  `;
}

function renderAbilities() {
  return `
    <div class="space-y-10">
      <div class="text-center max-w-2xl mx-auto space-y-2">
        <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider">Field Standards</span>
        <h2 class="text-3xl font-black text-white">The 8 Measurable Physical Dimensions</h2>
        <p class="text-xs text-slate-400">Objective athletic testing protocols focusing strictly on physical abilities.</p>
      </div>

      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        ${TESTS.map(t => `
          <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-3">
            <div class="flex justify-between items-start">
              <div>
                <span class="text-[10px] font-mono text-cyan-400 uppercase tracking-wider block">${t.attribute}</span>
                <h3 class="text-xl font-bold text-white">${t.name}</h3>
              </div>
              <span class="text-xs font-mono px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300">${t.unit}</span>
            </div>
            <p class="text-xs text-slate-300 leading-relaxed"><strong class="text-white">What it measures:</strong> ${t.measures}</p>
            <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs text-slate-400">
              <strong class="text-cyan-400 block text-[10px] font-mono uppercase mb-1">Standard Protocol:</strong>
              ${t.instructions}
            </div>
            <div class="text-xs font-mono text-slate-400 pt-1">Benchmarks: ${t.benchmark}</div>
          </div>
        `).join('')}
      </div>
    </div>
  `;
}

function renderLogin() {
  return `
    <div class="max-w-md mx-auto my-12 p-8 rounded-2xl bg-radar-card border border-radar-cardBorder shadow-2xl space-y-6">
      <div class="text-center space-y-1">
        <h2 class="text-2xl font-black text-white">Sign In to Apex Radar</h2>
        <p class="text-xs text-slate-400">Access your athlete radar or coaching discovery dashboard.</p>
      </div>
      <div id="auth-error-box" class="hidden p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs"></div>
      <form id="login-form" onsubmit="handleLoginSubmit(event)" class="space-y-4 text-xs">
        <div>
          <label class="block text-slate-300 font-medium mb-1">Email Address</label>
          <input type="email" id="login-email" required placeholder="athlete@apexradar.io or coach@academy.org" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
        </div>
        <div>
          <label class="block text-slate-300 font-medium mb-1">Password</label>
          <input type="password" id="login-password" required placeholder="Your password" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
        </div>
        <button type="submit" id="login-btn" class="w-full mt-2 bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold py-3 rounded-lg shadow-lg transition">
          Sign In
        </button>
      </form>
      <div class="text-center text-xs text-slate-400">
        New to Apex Radar? <button onclick="navigateTo('register')" class="text-cyan-400 font-semibold hover:underline">Register an Account</button>
      </div>
    </div>
  `;
}

function renderRegister() {
  const isAthlete = state.registrationRole === 'athlete';

  return `
    <div class="max-w-md mx-auto my-8 p-8 rounded-2xl bg-radar-card border border-radar-cardBorder shadow-2xl space-y-6">
      <div class="text-center space-y-1">
        <h2 class="text-2xl font-black text-white">Create Apex Radar Account</h2>
        <p class="text-xs text-slate-400">Choose your account type to proceed.</p>
      </div>

      <div class="grid grid-cols-2 gap-2 p-1.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono">
        <button type="button" onclick="setRegRole('athlete')" class="py-2.5 rounded-lg font-bold transition flex items-center justify-center space-x-1 ${isAthlete ? 'bg-cyan-500 text-slate-950 shadow-md' : 'text-slate-400 hover:text-white'}">
          <span>🏃 Athlete</span>
        </button>
        <button type="button" onclick="setRegRole('coach')" class="py-2.5 rounded-lg font-bold transition flex items-center justify-center space-x-1 ${!isAthlete ? 'bg-purple-500 text-white shadow-md' : 'text-slate-400 hover:text-white'}">
          <span>📋 Coach / Scout</span>
        </button>
      </div>

      <div id="auth-error-box" class="hidden p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs"></div>

      <form id="register-form" onsubmit="handleRegisterSubmit(event)" class="space-y-4 text-xs">
        <div>
          <label class="block text-slate-300 font-medium mb-1">Full Name *</label>
          <input type="text" id="reg-name" required placeholder="${isAthlete ? 'e.g. Jordan Sprint' : 'e.g. Coach Sarah Jenkins'}" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
        </div>
        <div>
          <label class="block text-slate-300 font-medium mb-1">Email Address *</label>
          <input type="email" id="reg-email" required placeholder="${isAthlete ? 'athlete@apexradar.io' : 'coach@athletics.org'}" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
        </div>
        <div>
          <label class="block text-slate-300 font-medium mb-1">Password *</label>
          <input type="password" id="reg-password" required minlength="6" placeholder="At least 6 characters" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
        </div>

        ${isAthlete ? `
          <div class="grid grid-cols-2 gap-4">
            <div>
              <label class="block text-slate-300 font-medium mb-1">Age * (Years)</label>
              <input type="number" id="reg-age" required min="8" max="99" placeholder="19" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
            </div>
            <div>
              <label class="block text-slate-300 font-medium mb-1">Height * (cm)</label>
              <input type="number" id="reg-height" required min="90" max="260" step="0.5" placeholder="180" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
            </div>
          </div>
          <div>
            <label class="block text-slate-300 font-medium mb-1">Gender *</label>
            <select id="reg-gender" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400">
              <option value="male">Male</option>
              <option value="female">Female</option>
              <option value="other">Other</option>
              <option value="prefer_not_to_say">Prefer not to say</option>
            </select>
          </div>
          <div>
            <label class="block text-slate-300 font-medium mb-1">Sporting Background (Optional)</label>
            <input type="text" id="reg-background" placeholder="e.g. Track, swimming, recreational" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-cyan-400" />
          </div>
        ` : `
          <div>
            <label class="block text-slate-300 font-medium mb-1">Primary Sport / Event Focus *</label>
            <input type="text" id="reg-sport" required placeholder="e.g. Track & Field, Swimming, Badminton, Tennis" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400" />
          </div>
          <div>
            <label class="block text-slate-300 font-medium mb-1">Organization / College / Academy *</label>
            <input type="text" id="reg-org" required placeholder="e.g. Metro Olympic Academy, Stanford Athletics" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400" />
          </div>
          <div>
            <label class="block text-slate-300 font-medium mb-1">Scouting Role Title *</label>
            <select id="reg-coach-role" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400">
              <option value="Coach">Coach</option>
              <option value="Head Coach">Head Coach</option>
              <option value="Talent Scout">Talent Scout</option>
              <option value="Recruiter">Collegiate Recruiter</option>
              <option value="Technical Director">Technical Director</option>
            </select>
          </div>
        `}

        <button type="submit" id="reg-btn" class="w-full mt-2 font-bold py-3 rounded-lg shadow-lg transition ${
          isAthlete ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950' : 'bg-purple-600 hover:bg-purple-500 text-white'
        }">
          Register as ${isAthlete ? 'Athlete' : 'Coach/Scout'}
        </button>
      </form>
      <div class="text-center text-xs text-slate-400">
        Already registered? <button onclick="navigateTo('login')" class="text-cyan-400 font-semibold hover:underline">Sign In</button>
      </div>
    </div>
  `;
}

function setRegRole(r) {
  state.registrationRole = r;
  renderApp();
}

async function renderDashboard() {
  if (!state.user) {
    navigateTo('login');
    return '';
  }
  if (state.user.role === 'coach') {
    navigateTo('coach_dashboard');
    return '';
  }

  try {
    const res = await apiCall('/assessments');
    state.assessments = res.assessments || [];
  } catch (e) {
    console.error(e);
  }

  const latest = state.assessments[0];

  return `
    <div class="space-y-8">
      <!-- Athlete Profile Header -->
      <div class="p-6 sm:p-8 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl">
        <div class="flex items-center space-x-4">
          <div class="w-16 h-16 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center text-2xl font-black text-cyan-400 font-mono glow-cyan">
            ${state.user.name?.charAt(0) || 'A'}
          </div>
          <div>
            <div class="flex items-center space-x-2">
              <h2 class="text-2xl font-black text-white">${state.user.name}</h2>
              <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">Verified Athlete</span>
            </div>
            <div class="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1 font-mono">
              <span>Age: <strong class="text-slate-200">${state.user.age} yrs</strong></span>
              <span>•</span>
              <span>Height: <strong class="text-slate-200">${state.user.height} cm</strong></span>
              <span>•</span>
              <span>Gender: <strong class="text-slate-200 capitalize">${state.user.gender}</strong></span>
              ${state.user.sporting_background ? `<span>•</span><span>Background: <strong class="text-slate-200">${state.user.sporting_background}</strong></span>` : ''}
            </div>
          </div>
        </div>

        <!-- 3 Quick Action Buttons -->
        <div class="flex flex-wrap items-center gap-2.5 w-full md:w-auto text-xs font-semibold">
          <button onclick="state.assessmentMode = 'camera'; navigateTo('assessment')" class="flex-1 sm:flex-none bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center justify-center space-x-1.5 glow-cyan">
            <span>📷 Live Camera</span>
          </button>
          <button onclick="state.assessmentMode = 'video'; navigateTo('assessment')" class="flex-1 sm:flex-none bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2.5 rounded-xl shadow-md transition flex items-center justify-center space-x-1.5">
            <span>🎥 Upload Video</span>
          </button>
          <button onclick="state.assessmentMode = 'manual'; navigateTo('assessment')" class="flex-1 sm:flex-none bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 px-3.5 py-2.5 rounded-xl transition flex items-center justify-center space-x-1.5">
            <span>✏️ Manual</span>
          </button>
        </div>
      </div>

      ${latest ? `
        <!-- Showcase Latest -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
          <div class="lg:col-span-5 p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col justify-between space-y-6">
            <div>
              <div class="flex items-center justify-between">
                <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider">Latest Assessment</span>
                ${latest.video_assessment ? `
                  <span class="text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/40 px-2.5 py-0.5 rounded-full font-bold">
                    MediaPipe Verified
                  </span>
                ` : latest.camera_assessment ? `
                  <span class="text-[10px] font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 px-2.5 py-0.5 rounded-full font-bold">
                    Live Camera / MediaPipe
                  </span>
                ` : `
                  <span class="text-[10px] font-mono bg-slate-800 text-slate-400 border border-slate-700 px-2.5 py-0.5 rounded-full">
                    Manually Entered
                  </span>
                `}
              </div>
              <h3 class="text-xl font-bold text-white mt-1">Physical Profile Overview</h3>
              <div class="mt-4 p-4 rounded-xl bg-slate-900 border border-slate-800 flex items-center space-x-4">
                <div class="text-4xl font-black font-mono text-cyan-400">${latest.physical_profile?.overall_score || 0}</div>
                <div>
                  <span class="text-xs font-semibold text-slate-200 block">Overall Athletic Score</span>
                  <span class="text-[11px] text-slate-400">Normalized physical performance index</span>
                </div>
              </div>
              <div class="mt-5 space-y-2">
                <span class="text-xs font-semibold uppercase text-slate-300 block">Key Measurable Strengths:</span>
                ${(latest.physical_profile?.strongest_abilities || []).map(s => `
                  <div class="flex justify-between items-center text-xs p-2 rounded bg-slate-900 border border-slate-800">
                    <span class="text-slate-300 font-medium">${s.label}</span>
                    <span class="font-mono text-cyan-400 font-bold">${s.score} / 100</span>
                  </div>
                `).join('')}
              </div>
            </div>
            <button onclick="navigateTo('profile', state.assessments[0])" class="w-full bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 hover:border-cyan-400 font-bold text-xs py-3 rounded-lg transition text-center">
              View Full Profile & AI Analysis →
            </button>
          </div>
          <div class="lg:col-span-7 p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col items-center justify-center">
            <span class="text-xs font-mono text-slate-400 self-start mb-2">Biomechanical Talent Radar</span>
            ${renderRadarChartSVG(latest.physical_profile?.scores || {}, 360)}
          </div>
        </div>

        <!-- History -->
        <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
          <h3 class="text-lg font-bold text-white">Previous Assessments History</h3>
          <div class="overflow-x-auto">
            <table class="w-full text-left text-xs font-mono">
              <thead>
                <tr class="border-b border-slate-800 text-slate-400">
                  <th class="pb-3">Date</th>
                  <th class="pb-3">Verification</th>
                  <th class="pb-3">Overall Score</th>
                  <th class="pb-3">Top Strength</th>
                  <th class="pb-3">Top Sport Match</th>
                  <th class="pb-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody class="divide-y divide-slate-800/60">
                ${state.assessments.map((a, idx) => `
                  <tr class="hover:bg-slate-800/40 transition">
                    <td class="py-3 text-slate-300">${new Date(a.created_at).toLocaleDateString()}</td>
                    <td class="py-3">
                      ${a.video_assessment 
                        ? '<span class="text-purple-300 font-bold px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-[10px]">MediaPipe Verified</span>'
                        : a.camera_assessment 
                          ? '<span class="text-emerald-300 font-bold px-2 py-0.5 rounded bg-emerald-500/10 border border-emerald-500/30 text-[10px]">Live Camera / MediaPipe</span>'
                          : '<span class="text-slate-500 text-[10px]">Manually Entered</span>'}
                    </td>
                    <td class="py-3 font-bold text-cyan-400">${a.physical_profile?.overall_score || 'N/A'}/100</td>
                    <td class="py-3 text-slate-300">${a.physical_profile?.strongest_abilities?.[0]?.label || '—'}</td>
                    <td class="py-3 text-emerald-400">${a.recommendations?.[0]?.name || '—'} (${a.recommendations?.[0]?.match_score}%)</td>
                    <td class="py-3 text-right">
                      <button onclick="navigateTo('profile', state.assessments[${idx}])" class="text-cyan-400 hover:underline font-bold">View Profile</button>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        </div>
      ` : `
        <div class="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-4">
          <div class="text-4xl">🎯</div>
          <h3 class="text-lg font-bold text-white">No Physical Assessments Yet</h3>
          <p class="text-xs text-slate-400 max-w-sm mx-auto">Choose your preferred assessment method: perform a live test using your webcam, upload a recorded test video for MediaPipe AI verification, or enter your measurements manually.</p>
          <div class="pt-2 flex flex-wrap justify-center gap-3">
            <button onclick="state.assessmentMode = 'camera'; navigateTo('assessment')" class="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-6 py-3 rounded-lg shadow-md transition glow-cyan">
              📷 Live Camera Test
            </button>
            <button onclick="state.assessmentMode = 'video'; navigateTo('assessment')" class="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-6 py-3 rounded-lg shadow-md transition">
              🎥 Upload Video
            </button>
            <button onclick="state.assessmentMode = 'manual'; navigateTo('assessment')" class="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs px-5 py-3 rounded-lg border border-slate-700 transition">
              ✏️ Manual Input
            </button>
          </div>
        </div>
      `}
    </div>
  `;
}

// -------------------------------------------------------------
// COACH DASHBOARD RENDERER
// -------------------------------------------------------------

async function renderCoachDashboard() {
  if (!state.user || state.user.role !== 'coach') {
    navigateTo('login');
    return '';
  }

  if (state.coachTab === 'discovery') {
    try {
      const q = new URLSearchParams();
      if (state.coachFilters.search) q.append('search', state.coachFilters.search);
      if (state.coachFilters.sport) q.append('sport', state.coachFilters.sport);
      if (state.coachFilters.sort_by) q.append('sort_by', state.coachFilters.sort_by);
      if (state.coachFilters.order) q.append('order', state.coachFilters.order);
      if (state.coachFilters.min_overall > 0) q.append('min_overall', state.coachFilters.min_overall);
      if (state.coachFilters.min_speed > 0) q.append('min_speed', state.coachFilters.min_speed);
      if (state.coachFilters.min_power > 0) q.append('min_power', state.coachFilters.min_power);
      if (state.coachFilters.min_agility > 0) q.append('min_agility', state.coachFilters.min_agility);
      if (state.coachFilters.min_endurance > 0) q.append('min_endurance', state.coachFilters.min_endurance);

      const qs = q.toString() ? `?${q.toString()}` : '';
      const res = await apiCall(`/coach/athletes${qs}`);
      state.scoutedAthletes = res.athletes || [];
    } catch (e) {
      console.error(e);
    }
  } else if (state.coachTab === 'shortlist') {
    try {
      const res = await apiCall('/coach/shortlist');
      state.shortlistedAthletes = res.shortlist || [];
    } catch (e) {
      console.error(e);
    }
  } else if (state.coachTab === 'connections') {
    try {
      const res = await apiCall('/coach/connections');
      state.coachConnections = res.connections || [];
    } catch (e) {
      console.error(e);
    }
  }

  const f = state.coachFilters;

  return `
    <div class="space-y-8">
      <div class="p-6 sm:p-8 rounded-2xl bg-radar-card border border-purple-500/30 flex flex-col md:flex-row justify-between items-start md:items-center gap-6 shadow-xl bg-gradient-to-br from-radar-card via-slate-900 to-purple-950/30">
        <div class="flex items-center space-x-4">
          <div class="w-16 h-16 rounded-2xl bg-purple-500/10 border border-purple-500/40 flex items-center justify-center text-2xl font-black text-purple-400 font-mono">
            ${state.user.name?.charAt(0) || 'C'}
          </div>
          <div>
            <div class="flex items-center space-x-2">
              <h2 class="text-2xl font-black text-white">${state.user.name}</h2>
              <span class="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 border border-purple-500/40">
                ${state.user.coach_role || 'Scout'}
              </span>
            </div>
            <div class="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1 font-mono">
              <span>Org: <strong class="text-slate-200">${state.user.organization || 'Independent'}</strong></span>
              <span>•</span>
              <span>Sport Focus: <strong class="text-purple-300">${state.user.sport || 'Multi-Sport'}</strong></span>
            </div>
          </div>
        </div>
        <div class="text-xs font-mono p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-center">
          <span class="text-slate-500 block text-[10px] uppercase">Portal Mode</span>
          <span class="text-purple-400 font-bold">Scouting & Recruitment</span>
        </div>
      </div>

      <div class="flex border-b border-slate-800 space-x-6 text-sm font-medium">
        <button onclick="setCoachTab('discovery')" class="pb-3 border-b-2 transition flex items-center space-x-2 ${
          state.coachTab === 'discovery' ? 'border-purple-400 text-purple-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
        }">
          <span>🔍 Athlete Discovery</span>
          <span class="text-xs px-2 py-0.5 rounded-full bg-slate-800 text-slate-300 font-mono">${state.scoutedAthletes.length}</span>
        </button>
        <button onclick="setCoachTab('shortlist')" class="pb-3 border-b-2 transition flex items-center space-x-2 ${
          state.coachTab === 'shortlist' ? 'border-purple-400 text-purple-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
        }">
          <span>⭐ Shortlisted Talent</span>
        </button>
        <button onclick="setCoachTab('connections')" class="pb-3 border-b-2 transition flex items-center space-x-2 ${
          state.coachTab === 'connections' ? 'border-purple-400 text-purple-400 font-bold' : 'border-transparent text-slate-400 hover:text-slate-200'
        }">
          <span>📬 Sent Inquiries</span>
        </button>
      </div>

      ${state.coachTab === 'discovery' ? `
        <div class="space-y-6">
          <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
            <div class="grid grid-cols-1 sm:grid-cols-12 gap-4">
              <div class="sm:col-span-5">
                <input type="text" placeholder="Search athlete by name or background..." value="${f.search}" oninput="updateCoachFilter('search', this.value)" class="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400" />
              </div>
              <div class="sm:col-span-4">
                <select onchange="updateCoachFilter('sport', this.value)" class="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400">
                  <option value="" ${f.sport === '' ? 'selected' : ''}>All Sports / Events</option>
                  <option value="sprinting" ${f.sport === 'sprinting' ? 'selected' : ''}>Track Sprinting</option>
                  <option value="long_jump" ${f.sport === 'long_jump' ? 'selected' : ''}>Long Jump</option>
                  <option value="distance_running" ${f.sport === 'distance_running' ? 'selected' : ''}>Distance Running</option>
                  <option value="badminton" ${f.sport === 'badminton' ? 'selected' : ''}>Badminton</option>
                  <option value="tennis" ${f.sport === 'tennis' ? 'selected' : ''}>Tennis</option>
                  <option value="table_tennis" ${f.sport === 'table_tennis' ? 'selected' : ''}>Table Tennis</option>
                  <option value="swimming" ${f.sport === 'swimming' ? 'selected' : ''}>Swimming</option>
                  <option value="gymnastics" ${f.sport === 'gymnastics' ? 'selected' : ''}>Gymnastics</option>
                  <option value="cycling" ${f.sport === 'cycling' ? 'selected' : ''}>Cycling</option>
                </select>
              </div>
              <div class="sm:col-span-3">
                <select onchange="updateCoachFilter('sort_by', this.value)" class="w-full px-4 py-2.5 rounded-xl bg-slate-900 border border-slate-700 text-xs text-white focus:outline-none focus:border-purple-400 font-mono">
                  <option value="overall" ${f.sort_by === 'overall' ? 'selected' : ''}>Highest Overall Score</option>
                  <option value="speed" ${f.sort_by === 'speed' ? 'selected' : ''}>Fastest Speed Score</option>
                  <option value="explosive_power" ${f.sort_by === 'explosive_power' ? 'selected' : ''}>Highest Power Score</option>
                  <option value="agility" ${f.sort_by === 'agility' ? 'selected' : ''}>Highest Agility Score</option>
                  <option value="reaction_time" ${f.sort_by === 'reaction_time' ? 'selected' : ''}>Quickest Reaction Score</option>
                  <option value="endurance" ${f.sort_by === 'endurance' ? 'selected' : ''}>Highest Endurance Score</option>
                  <option value="date" ${f.sort_by === 'date' ? 'selected' : ''}>Most Recently Assessed</option>
                </select>
              </div>
            </div>

            <div class="pt-2 flex items-center justify-between border-t border-slate-800 text-xs font-mono">
              <button onclick="toggleCoachAdvancedFilters()" class="text-purple-400 hover:text-purple-300 font-semibold">
                ${f.showAdvanced ? '▲ Hide Physical Ability Filters' : '▼ Filter by Minimum Physical Scores (Speed, Power, etc.)'}
              </button>
              ${(f.min_overall > 0 || f.min_speed > 0 || f.min_power > 0 || f.min_endurance > 0 || f.min_agility > 0) ? `
                <button onclick="clearCoachThresholds()" class="text-rose-400 hover:underline">Clear Ability Thresholds</button>
              ` : ''}
            </div>

            ${f.showAdvanced ? `
              <div class="grid grid-cols-2 sm:grid-cols-5 gap-4 pt-3 border-t border-slate-800 text-xs font-mono">
                <div>
                  <label class="text-slate-400 block mb-1">Min Overall: <strong class="text-cyan-400">${f.min_overall}</strong></label>
                  <input type="range" min="0" max="95" step="5" value="${f.min_overall}" oninput="updateCoachFilter('min_overall', this.value)" class="w-full accent-cyan-400" />
                </div>
                <div>
                  <label class="text-slate-400 block mb-1">Min Speed: <strong class="text-cyan-400">${f.min_speed}</strong></label>
                  <input type="range" min="0" max="95" step="5" value="${f.min_speed}" oninput="updateCoachFilter('min_speed', this.value)" class="w-full accent-cyan-400" />
                </div>
                <div>
                  <label class="text-slate-400 block mb-1">Min Power: <strong class="text-cyan-400">${f.min_power}</strong></label>
                  <input type="range" min="0" max="95" step="5" value="${f.min_power}" oninput="updateCoachFilter('min_power', this.value)" class="w-full accent-cyan-400" />
                </div>
                <div>
                  <label class="text-slate-400 block mb-1">Min Agility: <strong class="text-cyan-400">${f.min_agility}</strong></label>
                  <input type="range" min="0" max="95" step="5" value="${f.min_agility}" oninput="updateCoachFilter('min_agility', this.value)" class="w-full accent-cyan-400" />
                </div>
                <div>
                  <label class="text-slate-400 block mb-1">Min Endurance: <strong class="text-cyan-400">${f.min_endurance}</strong></label>
                  <input type="range" min="0" max="95" step="5" value="${f.min_endurance}" oninput="updateCoachFilter('min_endurance', this.value)" class="w-full accent-cyan-400" />
                </div>
              </div>
            ` : ''}
          </div>

          ${state.scoutedAthletes.length === 0 ? `
            <div class="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-2">
              <div class="text-3xl">🔍</div>
              <h3 class="text-lg font-bold text-white">No Athletes Matched Your Criteria</h3>
              <p class="text-xs text-slate-400">Try adjusting your filters or score thresholds.</p>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              ${state.scoutedAthletes.map(a => `
                <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder hover:border-purple-500/50 transition-all space-y-4 shadow-lg group">
                  <div class="flex items-start justify-between">
                    <div>
                      <h4 class="text-xl font-bold text-white group-hover:text-purple-300 transition">${a.name}</h4>
                      <div class="text-xs text-slate-400 font-mono mt-0.5">${a.age} yrs • ${a.height} cm • <span class="capitalize">${a.gender}</span></div>
                    </div>
                    <div class="flex items-center space-x-2">
                      <button onclick="toggleShortlistClient('${a.athlete_id}')" class="p-2 rounded-lg border text-xs font-mono transition ${
                        a.is_shortlisted ? 'bg-amber-500/20 text-amber-300 border-amber-500/40' : 'bg-slate-900 text-slate-500 border-slate-700 hover:text-white'
                      }">
                        ${a.is_shortlisted ? '★ Shortlisted' : '☆ Shortlist'}
                      </button>
                      <div class="p-2.5 rounded-xl bg-slate-900 border border-slate-800 text-center min-w-[65px]">
                        <span class="text-[9px] text-slate-500 font-mono uppercase block">Score</span>
                        <span class="text-lg font-black font-mono text-cyan-400">${a.overall_score || '—'}</span>
                      </div>
                    </div>
                  </div>

                  ${a.sporting_background ? `<div class="text-xs text-slate-400"><span class="font-semibold text-slate-300">Background:</span> ${a.sporting_background}</div>` : ''}

                  ${a.has_assessment ? `
                    <div class="space-y-2 pt-2 border-t border-slate-800">
                      <div class="grid grid-cols-4 gap-2 text-[11px] font-mono text-center">
                        <div class="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span class="text-slate-500 block text-[9px]">Speed</span>
                          <span class="text-cyan-400 font-bold">${a.scores.speed || 0}</span>
                        </div>
                        <div class="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span class="text-slate-500 block text-[9px]">Power</span>
                          <span class="text-cyan-400 font-bold">${a.scores.explosive_power || 0}</span>
                        </div>
                        <div class="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span class="text-slate-500 block text-[9px]">Agility</span>
                          <span class="text-cyan-400 font-bold">${a.scores.agility || 0}</span>
                        </div>
                        <div class="p-1.5 rounded bg-slate-900 border border-slate-800">
                          <span class="text-slate-500 block text-[9px]">Endurance</span>
                          <span class="text-cyan-400 font-bold">${a.scores.endurance || 0}</span>
                        </div>
                      </div>
                      ${a.top_recommendations?.length > 0 ? `
                        <div class="pt-2 flex flex-wrap gap-1.5 items-center">
                          <span class="text-[10px] font-mono text-slate-400">Top Alignment:</span>
                          ${a.top_recommendations.map(r => `<span class="text-[10px] font-mono px-2 py-0.5 rounded bg-purple-500/10 border border-purple-500/30 text-purple-300">${r.name} (${r.match_score}%)</span>`).join('')}
                        </div>
                      ` : ''}
                    </div>
                  ` : `
                    <div class="p-3 rounded-lg bg-slate-900/60 border border-slate-800 text-xs text-slate-500 italic">Assessment pending submission by athlete.</div>
                  `}

                  <div class="pt-3 border-t border-slate-800 flex items-center justify-between gap-3 text-xs">
                    <button onclick="viewAthleteScoutProfile('${a.athlete_id}')" class="flex-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 font-semibold py-2.5 rounded-lg transition text-center">
                      View Full Profile & Radar →
                    </button>
                    <button onclick="openConnectModal('${a.athlete_id}', '${a.name}')" class="bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2.5 rounded-lg transition">
                      Connect / Scout
                    </button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      ` : ''}

      ${state.coachTab === 'shortlist' ? `
        <div class="space-y-6">
          ${state.shortlistedAthletes.length === 0 ? `
            <div class="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-3">
              <div class="text-3xl">⭐</div>
              <h3 class="text-lg font-bold text-white">No Athletes Shortlisted Yet</h3>
              <p class="text-xs text-slate-400">Click "Shortlist" on any athlete card in Discovery to pin them here.</p>
            </div>
          ` : `
            <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
              ${state.shortlistedAthletes.map(a => `
                <div class="p-6 rounded-2xl bg-radar-card border border-amber-500/30 space-y-4 shadow-xl">
                  <div class="flex justify-between items-start">
                    <div>
                      <h4 class="text-xl font-bold text-white">${a.name}</h4>
                      <div class="text-xs text-slate-400 font-mono">${a.age} yrs • ${a.height} cm • Score: <strong class="text-cyan-400">${a.overall_score}/100</strong></div>
                    </div>
                    <button onclick="toggleShortlistClient('${a.athlete_id}')" class="text-xs text-rose-400 hover:underline font-mono">Remove</button>
                  </div>
                  <div class="flex gap-3 text-xs pt-2">
                    <button onclick="viewAthleteScoutProfile('${a.athlete_id}')" class="flex-1 bg-slate-800 hover:bg-slate-700 text-cyan-400 font-semibold py-2 rounded-lg">Full Profile</button>
                    <button onclick="openConnectModal('${a.athlete_id}', '${a.name}')" class="bg-purple-600 hover:bg-purple-500 text-white font-bold px-4 py-2 rounded-lg">Send Message</button>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      ` : ''}

      ${state.coachTab === 'connections' ? `
        <div class="space-y-6">
          ${state.coachConnections.length === 0 ? `
            <div class="p-16 rounded-2xl bg-radar-card border border-radar-cardBorder text-center space-y-2">
              <div class="text-3xl">📬</div>
              <h3 class="text-lg font-bold text-white">No Scouting Inquiries Sent Yet</h3>
              <p class="text-xs text-slate-400">Reach out to talent by clicking "Connect / Scout" on athlete cards.</p>
            </div>
          ` : `
            <div class="space-y-4">
              ${state.coachConnections.map(c => `
                <div class="p-5 rounded-xl bg-radar-card border border-radar-cardBorder space-y-3">
                  <div class="flex justify-between items-start text-xs font-mono">
                    <div>
                      <span class="text-purple-400 uppercase font-bold tracking-wider">${c.inquiry_type}</span>
                      <h4 class="text-base font-bold text-white font-sans mt-0.5">To: ${c.athlete_name}</h4>
                    </div>
                    <span class="text-slate-400">${new Date(c.created_at).toLocaleDateString()}</span>
                  </div>
                  <p class="text-xs text-slate-300 p-3 rounded-lg bg-slate-900 border border-slate-800 whitespace-pre-line leading-relaxed font-sans">${c.message}</p>
                  <div class="text-[11px] font-mono text-slate-500 flex justify-between">
                    <span>Contact Email: ${c.contact_email}</span>
                    <span class="text-emerald-400 font-bold uppercase">Status: ${c.status}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          `}
        </div>
      ` : ''}

      <!-- Connect Modal -->
      ${state.connectingAthlete ? `
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div class="max-w-lg w-full p-6 sm:p-8 rounded-2xl bg-radar-card border border-purple-500/40 shadow-2xl space-y-5">
            <div class="flex justify-between items-start border-b border-slate-800 pb-3">
              <div>
                <span class="text-xs font-mono text-purple-400 uppercase tracking-wider">Scouting Outreach</span>
                <h3 class="text-xl font-bold text-white mt-0.5">Connect with ${state.connectingAthlete.name}</h3>
              </div>
              <button onclick="closeConnectModal()" class="text-slate-400 hover:text-white text-lg font-bold">✕</button>
            </div>
            <form onsubmit="handleSendConnectionSubmit(event)" class="space-y-4 text-xs">
              <div>
                <label class="block text-slate-300 font-medium mb-1">Inquiry Type</label>
                <select id="conn-type" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400 font-mono">
                  <option value="Trial Invitation">Varsity / Academy Trial Invitation</option>
                  <option value="Scholarship Evaluation">Athletic Scholarship Evaluation</option>
                  <option value="Direct Recruitment">Direct Athletic Recruitment</option>
                  <option value="General Scouting Inquiry">General Biomechanical Scouting Inquiry</option>
                </select>
              </div>
              <div>
                <label class="block text-slate-300 font-medium mb-1">Personalized Message *</label>
                <textarea id="conn-message" rows="5" required class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400 font-sans leading-relaxed">Hello ${state.connectingAthlete.name},\n\nWe observed your physical performance profile on Apex Radar and are impressed by your measurable athletic potential. We would like to invite you to discuss potential competitive opportunities with ${state.user?.organization || 'our athletics program'}.\n\nBest regards,\n${state.user?.name} (${state.user?.coach_role || 'Scout'})</textarea>
              </div>
              <div>
                <label class="block text-slate-300 font-medium mb-1">Coach Direct Contact Email</label>
                <input type="email" id="conn-email" required value="${state.user?.email || ''}" class="w-full px-4 py-2.5 rounded-lg bg-slate-900 border border-slate-700 text-white focus:outline-none focus:border-purple-400" />
              </div>
              <div class="flex justify-end space-x-3 pt-3 border-t border-slate-800">
                <button type="button" onclick="closeConnectModal()" class="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300">Cancel</button>
                <button type="submit" class="px-6 py-2 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-bold shadow-md">Send Inquiry</button>
              </div>
            </form>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

function setCoachTab(tab) {
  state.coachTab = tab;
  renderApp();
}

function updateCoachFilter(k, val) {
  state.coachFilters[k] = val;
  renderApp();
}

function toggleCoachAdvancedFilters() {
  state.coachFilters.showAdvanced = !state.coachFilters.showAdvanced;
  renderApp();
}

function clearCoachThresholds() {
  state.coachFilters.min_overall = 0;
  state.coachFilters.min_speed = 0;
  state.coachFilters.min_power = 0;
  state.coachFilters.min_agility = 0;
  state.coachFilters.min_endurance = 0;
  renderApp();
}

async function toggleShortlistClient(athleteId) {
  try {
    const res = await apiCall(`/coach/shortlist/${athleteId}`, 'POST');
    renderApp();
  } catch (e) {
    alert('Shortlist update error: ' + e.message);
  }
}

function openConnectModal(id, name) {
  state.connectingAthlete = { athlete_id: id, name: name };
  renderApp();
}

function closeConnectModal() {
  state.connectingAthlete = null;
  renderApp();
}

async function handleSendConnectionSubmit(e) {
  e.preventDefault();
  const aid = state.connectingAthlete.athlete_id;
  const aname = state.connectingAthlete.name;
  const inquiry_type = document.getElementById('conn-type').value;
  const message = document.getElementById('conn-message').value;
  const contact_email = document.getElementById('conn-email').value;

  try {
    await apiCall(`/coach/connect/${aid}`, 'POST', { inquiry_type, message, contact_email });
    alert(`Inquiry successfully dispatched to ${aname}!`);
    state.connectingAthlete = null;
    renderApp();
  } catch (err) {
    alert('Failed to send inquiry: ' + err.message);
  }
}

async function viewAthleteScoutProfile(athleteId) {
  try {
    const res = await apiCall(`/coach/athletes/${athleteId}`);
    if (res.latest_assessment) {
      navigateTo('profile', res.latest_assessment);
    } else {
      alert('This athlete has registered but not yet submitted a physical assessment battery.');
    }
  } catch (e) {
    alert('Error loading athlete profile: ' + e.message);
  }
}

// -------------------------------------------------------------
// PROFILE RENDERER (Dual-Role: Athlete & Coach)
// -------------------------------------------------------------

function renderProfile() {
  const assessment = state.activeAssessment;
  const isCoach = state.user?.role === 'coach';

  if (!assessment) {
    return `
      <div class="p-16 text-center space-y-4">
        <h3 class="text-xl font-bold text-white">No Assessment Data Available</h3>
        <button onclick="navigateTo('${isCoach ? 'coach_dashboard' : 'dashboard'}')" class="bg-cyan-500 text-slate-950 font-bold text-xs px-6 py-2.5 rounded-lg">
          ${isCoach ? 'Return to Talent Discovery' : 'Go to Dashboard'}
        </button>
      </div>
    `;
  }

  const scores = assessment.physical_profile?.scores || {};
  const strongest = (assessment.physical_profile?.strongest_abilities || []).map(s => s.key);
  const development = (assessment.physical_profile?.development_areas || []).map(s => s.key);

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

  return `
    <div class="space-y-10 pb-16">
      <div class="p-6 sm:p-8 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col md:flex-row justify-between items-start md:items-center gap-4 shadow-xl">
        <div>
          <div class="flex items-center space-x-2 text-xs font-mono text-cyan-400 uppercase tracking-wider">
            <span>${isCoach ? 'Verified Athlete Biometric Dossier' : 'Physical Athlete Profile'}</span>
            <span>•</span>
            <span class="text-slate-400">Evaluated: ${new Date(assessment.created_at).toLocaleDateString()}</span>
          </div>
          <h2 class="text-3xl font-black text-white mt-1">${assessment.athlete_name}</h2>
          <div class="text-xs text-slate-400 font-mono mt-0.5">Age: ${assessment.athlete_age} yrs • Height: ${assessment.athlete_height} cm</div>
        </div>
        <div class="flex items-center space-x-3">
          <button onclick="window.print()" class="bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 font-semibold text-xs px-4 py-2.5 rounded-lg transition flex items-center space-x-1.5">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4a2 2 0 00-2-2H9a2 2 0 00-2 2v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z"/></svg>
            <span>Print Report</span>
          </button>
          ${isCoach ? `
            <button onclick="openConnectModal('${assessment.user_id}', '${assessment.athlete_name}')" class="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-md transition">
              Connect / Scout
            </button>
          ` : `
            <button onclick="navigateTo('assessment')" class="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-5 py-2.5 rounded-lg shadow-md transition">
              Retake Assessment
            </button>
          `}
        </div>
      </div>

      <!-- Verification Methodology Banner -->
      ${assessment.video_assessment ? `
        <div class="p-4 rounded-2xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div class="flex items-center space-x-3">
            <div class="p-2 rounded-xl bg-purple-500/20 text-purple-400 font-mono text-base">🎥</div>
            <div>
              <span class="font-bold text-white block">MediaPipe Verified (Recorded Video Analysis)</span>
              <span class="text-purple-200">
                ${assessment.video_assessment.test_name}: <strong>${assessment.video_assessment.movement_metric}</strong> (Score: ${assessment.video_assessment.score}/100 • Confidence: ${Math.round((assessment.video_assessment.confidence || 0.89) * 100)}%)
              </span>
            </div>
          </div>
          <span class="text-[11px] font-mono px-3 py-1 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/40 font-bold">
            MediaPipe Verified
          </span>
        </div>
      ` : assessment.camera_assessment ? `
        <div class="p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-lg">
          <div class="flex items-center space-x-3">
            <div class="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 font-mono text-base">📷</div>
            <div>
              <span class="font-bold text-white block">Live Camera / MediaPipe Verified</span>
              <span class="text-emerald-200">
                ${assessment.camera_assessment.test_name}: <strong>${assessment.camera_assessment.movement_metric}</strong> (${assessment.camera_assessment.form_quality || 'Full Depth Verified'})
              </span>
            </div>
          </div>
          <span class="text-[11px] font-mono px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
            Live Camera / MediaPipe
          </span>
        </div>
      ` : `
        <div class="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 text-xs flex items-center justify-between font-mono">
          <div>Assessment Methodology: <strong class="text-slate-200">Manually Entered</strong></div>
          <span class="text-[10px] uppercase px-2.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-400 font-semibold">
            Manually Entered
          </span>
        </div>
      `}

      <!-- Radar & Summary -->
      <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center p-8 rounded-3xl bg-radar-card border border-radar-cardBorder shadow-2xl">
        <div class="lg:col-span-6 flex flex-col items-center justify-center p-4 bg-slate-950/60 rounded-2xl border border-slate-800">
          <span class="text-xs font-mono text-cyan-400 self-start mb-2 uppercase tracking-wider">Biomechanical Talent Radar</span>
          ${renderRadarChartSVG(scores, 380)}
        </div>
        <div class="lg:col-span-6 space-y-6">
          <div class="p-6 rounded-2xl bg-slate-900 border border-slate-800 flex items-center justify-between">
            <div>
              <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider block">Overall Athletic Score</span>
              <div class="text-4xl font-black font-mono text-white mt-1">${assessment.physical_profile?.overall_score || 0} <span class="text-lg text-slate-500">/ 100</span></div>
              <span class="text-xs text-slate-400 block mt-1">Normalized physical benchmark</span>
            </div>
            <span class="text-xs font-bold uppercase tracking-wider px-3 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40">
              ${assessment.ai_analysis?.overall_rating_tier || 'Evaluated'}
            </span>
          </div>

          <div class="space-y-2">
            <h4 class="text-xs font-mono font-bold uppercase text-slate-300">Strongest Measurable Abilities</h4>
            <div class="grid grid-cols-3 gap-2">
              ${(assessment.physical_profile?.strongest_abilities || []).map(s => `
                <div class="p-3 rounded-xl bg-slate-900/80 border border-cyan-500/30 text-center">
                  <span class="text-xs text-slate-300 block font-semibold">${s.label}</span>
                  <span class="text-xl font-bold font-mono text-cyan-400">${s.score}</span>
                </div>
              `).join('')}
            </div>
          </div>

          <div class="space-y-2">
            <h4 class="text-xs font-mono font-bold uppercase text-slate-300">Target Development Areas</h4>
            <div class="grid grid-cols-3 gap-2">
              ${(assessment.physical_profile?.development_areas || []).map(s => `
                <div class="p-3 rounded-xl bg-slate-900/80 border border-amber-500/30 text-center">
                  <span class="text-xs text-slate-300 block font-semibold">${s.label}</span>
                  <span class="text-xl font-bold font-mono text-amber-400">${s.score}</span>
                </div>
              `).join('')}
            </div>
          </div>
        </div>
      </div>

      <!-- 8 Score Cards -->
      <section class="space-y-4">
        <h3 class="text-xl font-black text-white">8 Normalized Physical Scores</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          ${abilitiesConfig.map(c => {
            const sc = scores[c.key] || 0;
            const isStr = strongest.includes(c.key);
            const isDev = development.includes(c.key);
            const rawVal = assessment.raw_measurements?.[c.rawKey];
            return `
              <div class="p-5 rounded-xl bg-radar-card border ${isStr ? 'border-cyan-500/40' : (isDev ? 'border-amber-500/30' : 'border-radar-cardBorder')} space-y-2">
                <div class="flex justify-between items-center text-[10px] font-mono text-slate-400 uppercase">
                  <span>${c.protocol}</span>
                  ${isStr ? '<span class="text-cyan-300 font-bold bg-cyan-500/20 px-1.5 py-0.5 rounded">Strength</span>' : ''}
                  ${isDev ? '<span class="text-amber-300 font-bold bg-amber-500/20 px-1.5 py-0.5 rounded">Growth</span>' : ''}
                </div>
                <div class="flex justify-between items-baseline">
                  <h4 class="text-base font-bold text-white">${c.title}</h4>
                  <span class="text-2xl font-black font-mono text-cyan-400">${sc}<span class="text-xs text-slate-500">/100</span></span>
                </div>
                <div class="w-full bg-slate-800 rounded-full h-1.5 overflow-hidden">
                  <div class="h-1.5 bg-cyan-400 rounded-full" style="width: ${sc}%"></div>
                </div>
                <div class="flex justify-between text-xs text-slate-400 pt-1">
                  <span>Recorded:</span>
                  <span class="font-mono text-slate-200">${rawVal !== undefined ? `${rawVal} ${c.unit}` : 'N/A'}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </section>

      <!-- AI Analysis Section -->
      <section class="p-8 rounded-3xl bg-radar-card border border-radar-cardBorder space-y-6">
        <div class="flex justify-between items-center border-b border-slate-800 pb-3">
          <div>
            <span class="text-xs font-mono text-purple-400 uppercase tracking-wider">AI Biomechanical Analysis</span>
            <h3 class="text-xl font-black text-white">Athlete Narrative & Coaching Insights</h3>
          </div>
          <span class="text-[11px] font-mono px-3 py-1 rounded-full bg-purple-500/10 text-purple-300 border border-purple-500/30">
            ${assessment.ai_analysis?.provider || 'Sports Science Engine'}
          </span>
        </div>
        <div class="p-6 rounded-2xl bg-slate-900 border border-slate-800 text-sm text-slate-200 leading-relaxed">
          ${assessment.ai_analysis?.athlete_summary || ''}
        </div>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          <div class="p-4 rounded-xl bg-slate-900 border border-cyan-500/30 space-y-2">
            <h5 class="font-bold text-cyan-300 font-mono">⚡ Standout Physical Strengths</h5>
            <ul class="space-y-1.5 text-slate-300">
              ${(assessment.ai_analysis?.strengths_detail || assessment.ai_analysis?.strengths || []).map(s => `<li>• ${s}</li>`).join('')}
            </ul>
          </div>
          <div class="p-4 rounded-xl bg-slate-900 border border-amber-500/30 space-y-2">
            <h5 class="font-bold text-amber-300 font-mono">🎯 Development & Conditioning Areas</h5>
            <ul class="space-y-1.5 text-slate-300">
              ${(assessment.ai_analysis?.development_areas_detail || assessment.ai_analysis?.development_areas || []).map(s => `<li>• ${s}</li>`).join('')}
            </ul>
          </div>
        </div>
        <div class="p-3 rounded-lg bg-slate-950 border border-slate-800 text-[11px] text-slate-500 font-mono">
          ${assessment.ai_analysis?.disclaimer || ''}
        </div>
      </section>

      <!-- Sports Recommendations -->
      <section class="space-y-4">
        <h3 class="text-xl font-black text-white">Recommended Individual Sports & Events</h3>
        <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
          ${(assessment.recommendations || []).map((sport, idx) => `
            <div class="p-6 rounded-xl bg-radar-card border ${idx === 0 ? 'border-cyan-500/50 shadow-xl' : 'border-radar-cardBorder'} space-y-3">
              <div class="flex justify-between items-start">
                <div>
                  <span class="text-[10px] font-mono text-cyan-400 uppercase block">${sport.category}</span>
                  <h4 class="text-lg font-bold text-white">${sport.name}</h4>
                </div>
                <div class="text-right">
                  <div class="text-xl font-black font-mono text-cyan-400">${sport.match_score}%</div>
                  <span class="text-[9px] font-semibold uppercase px-1.5 py-0.5 rounded border border-slate-700 text-slate-300">${sport.tier}</span>
                </div>
              </div>
              <p class="text-xs text-slate-400 leading-relaxed">${sport.description}</p>
              <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 text-[11px] text-slate-300 leading-relaxed">
                <strong class="text-cyan-400 font-mono block text-[9px] uppercase mb-0.5">Rationale:</strong>
                ${sport.rationale}
              </div>
            </div>
          `).join('')}
        </div>
      </section>

      <div class="flex items-center justify-between pt-6 border-t border-slate-800">
        <button onclick="navigateTo('${isCoach ? 'coach_dashboard' : 'dashboard'}')" class="bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs px-5 py-2.5 rounded-lg transition">
          ${isCoach ? '← Back to Athlete Discovery' : '← Back to Athlete Dashboard'}
        </button>
        ${!isCoach ? `
          <button onclick="navigateTo('assessment')" class="bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs px-6 py-2.5 rounded-lg shadow-md transition">
            Start New Assessment
          </button>
        ` : ''}
      </div>
    </div>
  `;
}

// -------------------------------------------------------------
// 3-CARD METHOD SELECTOR RENDERER
// -------------------------------------------------------------

function renderMethodSelectorHTML() {
  const mode = state.assessmentMode;
  return `
    <div class="space-y-3">
      <div class="flex justify-between items-center">
        <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider block">Choose how to complete this physical assessment:</span>
        <span class="text-[11px] font-mono text-slate-500">3 Available Methods</span>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <!-- Live Camera -->
        <button onclick="switchAssessmentMode('camera')" class="p-5 rounded-2xl border text-left transition-all space-y-2 cursor-pointer ${
          mode === 'camera' 
            ? 'bg-cyan-500/10 border-cyan-500/80 shadow-lg shadow-cyan-500/10' 
            : 'bg-radar-card border-radar-cardBorder hover:border-slate-700'
        }">
          <div class="flex items-center justify-between">
            <div class="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center text-lg">📷</div>
            ${mode === 'camera' ? '<span class="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse"></span>' : ''}
          </div>
          <div>
            <h4 class="font-bold text-white text-sm">📷 Live Camera</h4>
            <p class="text-xs text-slate-400 mt-0.5">Perform the test now with live pose tracking.</p>
          </div>
        </button>

        <!-- Upload Video -->
        <button onclick="switchAssessmentMode('video')" class="p-5 rounded-2xl border text-left transition-all space-y-2 cursor-pointer ${
          mode === 'video' 
            ? 'bg-purple-500/10 border-purple-500/80 shadow-lg shadow-purple-500/10' 
            : 'bg-radar-card border-radar-cardBorder hover:border-slate-700'
        }">
          <div class="flex items-center justify-between">
            <div class="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center text-lg">🎥</div>
            ${mode === 'video' ? '<span class="w-2.5 h-2.5 rounded-full bg-purple-400 animate-pulse"></span>' : ''}
          </div>
          <div>
            <h4 class="font-bold text-white text-sm">🎥 Upload Video</h4>
            <p class="text-xs text-slate-400 mt-0.5">Verify recorded footage using MediaPipe.</p>
          </div>
        </button>

        <!-- Manual Input -->
        <button onclick="switchAssessmentMode('manual')" class="p-5 rounded-2xl border text-left transition-all space-y-2 cursor-pointer ${
          mode === 'manual' 
            ? 'bg-amber-500/10 border-amber-500/80 shadow-lg shadow-amber-500/10' 
            : 'bg-radar-card border-radar-cardBorder hover:border-slate-700'
        }">
          <div class="flex items-center justify-between">
            <div class="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center text-lg">✏️</div>
            ${mode === 'manual' ? '<span class="w-2.5 h-2.5 rounded-full bg-amber-400"></span>' : ''}
          </div>
          <div>
            <h4 class="font-bold text-white text-sm">✏️ Manual Input</h4>
            <p class="text-xs text-slate-400 mt-0.5">Enter stopwatch & field tape measurements directly.</p>
          </div>
        </button>
      </div>
    </div>
  `;
}

// -------------------------------------------------------------
// VIDEO UPLOAD ASSESSMENT VIEW
// -------------------------------------------------------------

function renderVideoAssessmentView() {
  const vs = state.videoState;

  return `
    <div class="space-y-6">
      ${renderMethodSelectorHTML()}

      <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div class="flex items-center space-x-2 text-xs font-mono text-purple-400 uppercase tracking-wider">
            <span>AI Video Movement Verification</span>
            <span>•</span>
            <span class="text-slate-400">MediaPipe Pose CV</span>
          </div>
          <h2 class="text-2xl font-black text-white mt-1">Upload Recorded Physical Test</h2>
          <p class="text-xs text-slate-400">Upload recorded movement video. MediaPipe tracks 33 body landmarks and calculates verified test measurements.</p>
        </div>

        <div class="px-3.5 py-1.5 rounded-full border text-xs font-mono font-bold flex items-center space-x-2 ${
          vs.verificationState === 'VERIFIED'
            ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 glow-neon'
            : vs.verificationState === 'ANALYZING'
              ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400 animate-pulse'
              : vs.verificationState === 'FAILED'
                ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                : 'bg-slate-900 border-slate-700 text-slate-400'
        }">
          <span>Status: ${vs.verificationState}</span>
        </div>
      </div>

      <!-- Test selector -->
      <div class="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
        <span class="text-slate-300 font-semibold">Select Movement in Video:</span>
        <div class="flex space-x-2">
          <button onclick="setVideoSelectedTest('vertical_jump')" class="px-3.5 py-2 rounded-lg font-bold transition ${
            vs.selectedTest === 'vertical_jump' ? 'bg-purple-600 text-white shadow-md' : 'bg-slate-800 text-slate-400 hover:text-white'
          }">
            Vertical Jump (Explosive Power cm)
          </button>
          <button onclick="setVideoSelectedTest('squat_movement')" class="px-3.5 py-2 rounded-lg font-bold transition ${
            vs.selectedTest === 'squat_movement' ? 'bg-purple-600 text-white shadow-md' : 'bg-slate-800 text-slate-400 hover:text-white'
          }">
            Squat Movement (Reps & Depth)
          </button>
        </div>
      </div>

      ${!vs.file ? `
        <!-- File Dropzone -->
        <div onclick="document.getElementById('video-upload-input').click()" class="p-12 rounded-3xl border-2 border-dashed border-slate-700 hover:border-purple-500/70 bg-radar-card/50 hover:bg-slate-900/60 transition cursor-pointer text-center space-y-4">
          <input id="video-upload-input" type="file" accept="video/mp4,video/webm,video/quicktime,video/*" onchange="handleVideoFileSelect(event)" class="hidden" />
          <div class="w-16 h-16 mx-auto rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 text-2xl">
            🎥
          </div>
          <div>
            <h3 class="text-lg font-bold text-white">Select or Drop Your Recorded Physical Test Video</h3>
            <p class="text-xs text-slate-400 mt-1">Supports MP4, WebM, and MOV up to 100MB</p>
          </div>
          <div class="inline-block px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-lg transition">
            Browse Video File
          </div>
        </div>
      ` : `
        <!-- Video Preview and Analysis Viewport -->
        <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div class="lg:col-span-8 relative rounded-3xl overflow-hidden bg-slate-950 border border-radar-cardBorder aspect-video shadow-2xl flex items-center justify-center">
            <video id="uploaded-video-el" src="${vs.url}" playsinline muted class="w-full h-full object-contain"></video>
            <canvas id="uploaded-video-canvas" class="absolute inset-0 w-full h-full object-contain pointer-events-none"></canvas>

            ${vs.verificationState === 'ANALYZING' ? `
              <div class="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm p-6 text-center space-y-4">
                <div class="w-12 h-12 rounded-full border-2 border-purple-400 border-t-transparent animate-spin"></div>
                <div class="space-y-1">
                  <h4 class="text-base font-bold text-white font-mono">Analyzing Video with MediaPipe</h4>
                  <p class="text-xs text-slate-300 max-w-sm">${vs.statusText}</p>
                </div>
                <div class="w-64 bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
                  <div id="video-analysis-progressbar" class="h-2 bg-gradient-to-r from-purple-500 to-cyan-400 rounded-full transition-all duration-200" style="width: ${vs.progressPercent}%"></div>
                </div>
                <span class="text-xs font-mono text-purple-300 font-bold">${vs.progressPercent}% Completed</span>
              </div>
            ` : ''}
          </div>

          <div class="lg:col-span-4 space-y-6">
            <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
              <div class="flex justify-between items-start">
                <div>
                  <span class="text-[10px] font-mono text-purple-400 uppercase tracking-wider block">Selected Video</span>
                  <h4 class="text-sm font-bold text-white truncate max-w-[200px]" title="${vs.file.name}">
                    ${vs.file.name}
                  </h4>
                </div>
                <button onclick="handleVideoRemove()" title="Remove video" class="text-slate-400 hover:text-rose-400 p-1 text-sm font-bold">✕</button>
              </div>

              <div class="p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono text-slate-300">
                <span>File Size: <strong>${(vs.file.size / (1024 * 1024)).toFixed(1)} MB</strong></span>
              </div>

              <div class="pt-2 space-y-2">
                ${vs.verificationState === 'PENDING' ? `
                  <button onclick="handleAnalyzeVideoClient()" class="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg transition flex items-center justify-center space-x-2">
                    <span>⚡ Analyze Video with MediaPipe</span>
                  </button>
                ` : ''}
                <button onclick="handleVideoRemove()" class="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs border border-slate-700 transition">
                  Replace Video
                </button>
              </div>

              <div class="pt-2 border-t border-slate-800 text-[11px] text-slate-500 leading-relaxed">
                🔒 Video is analyzed locally in your browser. Video files are never uploaded or permanently stored.
              </div>
            </div>
          </div>
        </div>
      `}

      <!-- Verification Success Result Display -->
      ${vs.verificationState === 'VERIFIED' && vs.analysisResult ? `
        <div class="p-6 sm:p-8 rounded-3xl bg-radar-card border border-emerald-500/40 shadow-2xl space-y-6">
          <div class="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
            <div>
              <span class="text-xs font-mono text-emerald-400 uppercase tracking-wider font-bold">✓ Video Analysis Complete</span>
              <h3 class="text-xl font-black text-white mt-1">${vs.analysisResult.test_name}</h3>
            </div>
            <span class="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold text-xs font-mono">
              MediaPipe Verified
            </span>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div class="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center space-x-2 text-emerald-300">
              <span>✓ Person Detected</span>
            </div>
            <div class="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center space-x-2 text-emerald-300">
              <span>✓ Movement Detected</span>
            </div>
            <div class="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center space-x-2 text-emerald-300">
              <span>✓ Test Verified</span>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div class="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span class="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Measured Result</span>
              <div class="text-3xl font-black font-mono text-white">${vs.analysisResult.result} <span class="text-base text-slate-400">${vs.analysisResult.unit}</span></div>
              <span class="text-[11px] text-slate-500 font-mono">${vs.analysisResult.movement_metric}</span>
            </div>
            <div class="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span class="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Confidence</span>
              <div class="text-3xl font-black font-mono text-emerald-400">${Math.round((vs.analysisResult.confidence || 0.89) * 100)}%</div>
              <span class="text-[11px] text-slate-500 font-mono">High Landmark Certainty</span>
            </div>
            <div class="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span class="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Physical Ability Score</span>
              <div class="text-3xl font-black font-mono text-cyan-400">${vs.analysisResult.score} <span class="text-base text-slate-500">/ 100</span></div>
              <span class="text-[11px] text-slate-500 font-mono">Deterministic Physical Index</span>
            </div>
          </div>

          <div class="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800">
            <button onclick="handleAnalyzeVideoClient()" class="text-xs font-mono text-slate-400 hover:text-white underline">Re-analyze Video</button>
            <button onclick="applyVideoResultToAssessment()" class="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-xl transition glow-neon">
              <span>Use Result in Physical Assessment →</span>
            </button>
          </div>
        </div>
      ` : ''}

      <!-- Failure Display -->
      ${vs.verificationState === 'FAILED' ? `
        <div class="p-6 sm:p-8 rounded-3xl bg-radar-card border border-rose-500/40 shadow-2xl space-y-5">
          <div>
            <h3 class="text-lg font-bold text-white">Video could not be reliably verified</h3>
            <p class="text-xs text-rose-200 mt-1">${vs.failureReason}</p>
          </div>
          <div class="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-400 space-y-1">
            <strong class="text-slate-200 font-mono uppercase block text-[11px]">Possible Reasons:</strong>
            <div>• Person was not clearly visible or partly out of camera frame</div>
            <div>• Insufficient lighting or camera shake during movement</div>
            <div>• Camera angle obscured key joint landmarks</div>
            <div>• The required physical movement was not completed</div>
          </div>
          <div class="flex flex-wrap gap-3 pt-2">
            <button onclick="handleVideoRemove()" class="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md transition">
              Upload Another Video
            </button>
            <button onclick="switchAssessmentMode('camera')" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 font-semibold text-xs transition">
              Try Live Camera
            </button>
            <button onclick="switchAssessmentMode('manual')" class="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold text-xs transition">
              Enter Result Manually
            </button>
          </div>
        </div>
      ` : ''}
    </div>
  `;
}

// -------------------------------------------------------------
// LIVE CAMERA ASSESSMENT VIEW
// -------------------------------------------------------------

function renderCameraAssessmentView() {
  const cs = state.cameraState;

  return `
    <div class="space-y-6">
      ${renderMethodSelectorHTML()}

      <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div class="flex items-center space-x-2 text-xs font-mono text-cyan-400 uppercase tracking-wider">
            <span>Live Camera Movement Testing</span>
            <span>•</span>
            <span class="text-slate-400">MediaPipe Pose v0.5</span>
          </div>
          <h2 class="text-2xl font-black text-white mt-1">Squat Movement & Depth Assessment</h2>
          <p class="text-xs text-slate-400">Automated biomechanical rep counting and joint flexion depth measurement.</p>
        </div>

        <div class="flex items-center space-x-3">
          <div id="camera-pose-status" class="px-3 py-1.5 rounded-full border text-xs font-mono font-bold flex items-center space-x-2 ${
            cs.poseDetected 
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 glow-neon' 
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }">
            <span class="w-2.5 h-2.5 rounded-full ${cs.poseDetected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}"></span>
            <span>Pose Detection: ${cs.poseDetected ? 'Detected' : 'Not Detected'}</span>
          </div>
        </div>
      </div>

      ${cs.error ? `
        <div class="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 space-y-4">
          <div>
            <h4 class="font-bold text-sm text-white">Camera Unavailable</h4>
            <p class="text-xs text-rose-200 mt-1">${cs.error}</p>
          </div>
          <div class="pt-1">
            <span class="text-xs text-slate-300 font-semibold block mb-2 font-mono">Choose another assessment method:</span>
            <div class="flex flex-wrap gap-3">
              <button onclick="switchAssessmentMode('video')" class="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-md transition">
                🎥 Upload Video Instead
              </button>
              <button onclick="switchAssessmentMode('manual')" class="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold text-xs px-5 py-2.5 rounded-lg transition">
                ✏️ Enter Result Manually
              </button>
              <button onclick="initMediaPipeCamera()" class="bg-slate-900 hover:bg-slate-800 text-slate-400 text-xs px-4 py-2.5 rounded-lg transition">
                Retry Camera
              </button>
            </div>
          </div>
        </div>
      ` : ''}

      <div class="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div class="lg:col-span-8 relative rounded-3xl overflow-hidden bg-slate-950 border border-radar-cardBorder aspect-video shadow-2xl flex items-center justify-center">
          ${cs.loading ? `
            <div class="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 space-y-3 text-slate-300 text-xs font-mono">
              <div class="w-8 h-8 border-2 border-cyan-400 border-t-transparent rounded-full animate-spin"></div>
              <span>Initializing Camera & Loading MediaPipe Models...</span>
            </div>
          ` : ''}

          <video id="camera-video" playsinline muted class="w-full h-full object-cover transform -scale-x-100"></video>
          <canvas id="camera-canvas" class="absolute inset-0 w-full h-full object-cover pointer-events-none transform -scale-x-100"></canvas>

          ${cs.testState === 'countdown' ? `
            <div class="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
              <div id="camera-countdown-number" class="text-8xl font-black font-mono text-cyan-400 animate-ping">
                ${cs.countdown}
              </div>
            </div>
          ` : ''}

          <div class="absolute top-4 left-4 z-10 space-y-2 pointer-events-none">
            <div class="bg-slate-900/80 backdrop-blur-md border border-slate-700 px-3 py-1.5 rounded-xl text-xs font-mono flex items-center space-x-2">
              <span class="text-slate-400">Flexion Angle:</span>
              <span id="hud-angle-val" class="text-white font-bold">${cs.currentAngle}°</span>
            </div>
            <div id="hud-stage-badge" class="px-3 py-1.5 rounded-xl text-xs font-mono font-bold border backdrop-blur-md uppercase tracking-wider bg-slate-900/80 border-slate-700 text-slate-400">
              • Standing Ready
            </div>
          </div>

          <div class="absolute top-4 right-4 z-10 pointer-events-none">
            <div class="p-4 rounded-2xl bg-slate-900/90 backdrop-blur-md border border-slate-700 text-center min-w-[90px]">
              <span class="text-[10px] font-mono text-slate-400 uppercase tracking-widest block">Reps</span>
              <span id="hud-rep-count" class="text-4xl font-black font-mono leading-none text-white">${cs.reps}</span>
            </div>
          </div>

          ${!cs.poseDetected && !cs.loading && !cs.error ? `
            <div class="absolute bottom-4 inset-x-4 z-10 p-3 rounded-xl bg-slate-900/85 backdrop-blur-md border border-amber-500/30 text-amber-300 text-center text-xs font-mono">
              ⚠️ Step back until your full body (head to ankles) is inside camera view.
            </div>
          ` : ''}
        </div>

        <div class="lg:col-span-4 space-y-6">
          <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
            <h3 class="text-sm font-bold uppercase tracking-wider text-cyan-400 font-mono">
              Standard Camera Protocol
            </h3>
            <ul class="text-xs text-slate-300 space-y-2.5 leading-relaxed">
              <li class="flex items-start space-x-2">
                <span class="text-cyan-400 font-bold">•</span>
                <span><strong>Full Body View:</strong> Stand where your head, hips, knees, and feet are visible.</span>
              </li>
              <li class="flex items-start space-x-2">
                <span class="text-cyan-400 font-bold">•</span>
                <span><strong>Squat Execution:</strong> Descend smoothly until knee angle drops below 105°, then stand upright.</span>
              </li>
            </ul>
            <div class="pt-2 border-t border-slate-800 text-[11px] text-slate-500 leading-normal">
              🔒 Video is processed locally in your browser and is not stored.
            </div>
          </div>

          <div class="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
            <span class="text-xs font-mono text-slate-400 uppercase tracking-wider block">Live Test Metrics</span>
            <div class="grid grid-cols-2 gap-3 text-center">
              <div class="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <span class="text-[10px] text-slate-400 font-mono uppercase block">Reps Counted</span>
                <span id="card-reps-counted" class="text-2xl font-black font-mono text-cyan-400">${cs.reps}</span>
              </div>
              <div class="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <span class="text-[10px] text-slate-400 font-mono uppercase block">Peak Depth</span>
                <span id="card-peak-depth" class="text-2xl font-black font-mono text-emerald-400">${cs.bestDepthAngle !== null ? `${cs.bestDepthAngle}°` : '—'}</span>
              </div>
            </div>

            <div class="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono space-y-1">
              <div class="flex justify-between text-slate-400">
                <span>Duration:</span>
                <span id="card-duration" class="text-white font-bold">${cs.elapsedSeconds}s</span>
              </div>
              <div class="flex justify-between text-slate-400">
                <span>Movement Target:</span>
                <span class="text-emerald-400">≤ 105° Knee Angle</span>
              </div>
            </div>

            <div class="pt-2 space-y-2">
              ${cs.testState === 'ready' ? `
                <button id="btn-camera-start" onclick="startCameraCountdownAndTest()" disabled class="w-full py-3.5 rounded-xl font-extrabold text-sm transition shadow-lg flex items-center justify-center space-x-2 bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700">
                  Stand in View to Start
                </button>
              ` : ''}

              ${cs.testState === 'in_progress' ? `
                <button onclick="stopCameraTest()" class="w-full bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-sm py-3.5 rounded-xl shadow-lg transition">
                  Stop Test
                </button>
              ` : ''}

              ${cs.testState === 'completed' ? `
                <div class="space-y-2">
                  <button onclick="applyCameraResultToAssessment()" class="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm py-3.5 rounded-xl shadow-xl transition flex items-center justify-center space-x-2 glow-neon">
                    <span>Apply Result & Continue Assessment →</span>
                  </button>
                  <button onclick="retryCameraTest()" class="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs py-2.5 rounded-xl border border-slate-700 transition">
                    Retry Test
                  </button>
                </div>
              ` : ''}

              <div class="pt-1 flex gap-2">
                <button onclick="switchAssessmentMode('video')" class="flex-1 text-slate-400 hover:text-purple-400 text-xs py-2 text-center transition font-mono">
                  🎥 Upload Video Instead
                </button>
                <button onclick="switchAssessmentMode('manual')" class="flex-1 text-slate-400 hover:text-slate-200 text-xs py-2 text-center transition font-mono">
                  ✏️ Enter Manually
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  `;
}

// -------------------------------------------------------------
// ASSESSMENT WORKFLOW (3-Way Multi-Method Architecture)
// -------------------------------------------------------------

function renderAssessment() {
  if (!state.user) {
    navigateTo('login');
    return '';
  }
  if (state.user.role === 'coach') {
    navigateTo('coach_dashboard');
    return '';
  }

  if (state.assessmentMode === 'camera') {
    setTimeout(() => {
      if (!state.cameraState.stream && !state.cameraState.loading) {
        initMediaPipeCamera();
      }
    }, 50);
    return renderCameraAssessmentView();
  }

  if (state.assessmentMode === 'video') {
    return renderVideoAssessmentView();
  }

  const isReview = state.currentStep === TESTS.length;
  const currentTest = TESTS[state.currentStep];

  return `
    <div class="max-w-4xl mx-auto space-y-6">
      ${renderMethodSelectorHTML()}

      <!-- Verification Badge if verified via Video or Live Camera -->
      ${state.videoAssessmentData ? `
        <div class="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div class="flex items-center space-x-2">
            <span class="font-bold">✓ MediaPipe Verified (Video Analysis):</span>
            <span>${state.videoAssessmentData.test_name} — ${state.videoAssessmentData.movement_metric} (Score: ${state.videoAssessmentData.score}/100, Confidence: ${Math.round((state.videoAssessmentData.confidence || 0.89) * 100)}%)</span>
          </div>
          <button onclick="switchAssessmentMode('video')" class="text-[11px] font-mono underline hover:text-white">
            Re-upload Video
          </button>
        </div>
      ` : state.cameraAssessmentData ? `
        <div class="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
          <div class="flex items-center space-x-2">
            <span class="font-bold">✓ Live Camera / MediaPipe:</span>
            <span>${state.cameraAssessmentData.movement_metric} (${state.cameraAssessmentData.test_name})</span>
          </div>
          <button onclick="switchAssessmentMode('camera')" class="text-[11px] font-mono underline hover:text-white">
            Retake Live Camera Test
          </button>
        </div>
      ` : isReview ? `
        <div class="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-400 flex items-center justify-between">
          <div>Method: <strong class="text-slate-200">Manually Entered</strong></div>
          <span class="text-[10px] px-2 py-0.5 rounded bg-slate-800 border border-slate-700">Manual Entry</span>
        </div>
      ` : ''}

      <div class="flex items-center justify-between">
        <div>
          <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider">
            ${isReview ? 'Final Verification' : `Physical Assessment Battery • Test ${state.currentStep + 1} of 8`}
          </span>
          <h2 class="text-2xl font-black text-white">
            ${isReview ? 'Review & Submit Assessment' : currentTest.name}
          </h2>
        </div>
        <div class="flex items-center space-x-3">
          <button onclick="prefillDemoAssessment()" class="text-[11px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3 py-1.5 rounded-lg transition">
            Prefill Demo Values
          </button>
        </div>
      </div>

      <div class="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
        <div class="h-2 bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-full transition-all duration-300" style="width: ${(state.currentStep / TESTS.length) * 100}%"></div>
      </div>

      <div id="wizard-error" class="hidden p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs"></div>

      <div class="p-8 rounded-2xl bg-radar-card border border-radar-cardBorder shadow-2xl space-y-6">
        ${!isReview ? `
          <div class="space-y-6">
            <div class="space-y-2">
              <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider block">Ability: ${currentTest.attribute}</span>
              <p class="text-xs text-slate-300 leading-relaxed"><strong class="text-white">What it measures:</strong> ${currentTest.measures}</p>
              <div class="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300">
                <strong class="text-cyan-400 font-mono text-[11px] uppercase tracking-wider block mb-1">Standard Protocol Instructions:</strong>
                ${currentTest.instructions}
              </div>
            </div>
            <div class="space-y-2">
              <label class="block text-slate-200 font-semibold text-xs">Recorded Measurement (${currentTest.unit}) *</label>
              <div class="relative">
                <input type="number" step="${currentTest.step}" min="${currentTest.min}" max="${currentTest.max}" id="test-input" placeholder="${currentTest.placeholder}" value="${state.measurements[currentTest.id]}" oninput="updateMeasurement('${currentTest.id}', this.value)" class="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-cyan-400 text-lg font-mono font-bold focus:outline-none focus:border-cyan-400" />
                <span class="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">${currentTest.unit}</span>
              </div>
              <div class="flex justify-between text-[11px] font-mono text-slate-400 pt-1">
                <span>Valid: ${currentTest.min} – ${currentTest.max} ${currentTest.unit}</span>
                <span class="text-slate-300">${currentTest.benchmark}</span>
              </div>
            </div>
          </div>
        ` : `
          <div class="space-y-6">
            <div>
              <span class="text-xs font-mono text-cyan-400 uppercase tracking-wider">Final Verification</span>
              <h3 class="text-lg font-bold text-white mt-1">Confirm Your 8 Recorded Biometrics</h3>
              <p class="text-xs text-slate-400">Review your numbers before submitting to the deterministic mathematical scoring engine.</p>
            </div>
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
              ${TESTS.map(t => `
                <div class="p-3 rounded-lg bg-slate-900 border border-slate-800 flex justify-between items-center">
                  <div>
                    <span class="text-slate-400 block text-[10px]">${t.attribute}</span>
                    <span class="text-white font-semibold">${t.name}</span>
                  </div>
                  <div class="text-right">
                    <span class="text-cyan-400 font-bold text-sm">${state.measurements[t.id]}</span>
                    <span class="text-slate-500 text-[10px] ml-1">${t.unit}</span>
                  </div>
                </div>
              `).join('')}
            </div>
          </div>
        `}

        <div class="flex items-center justify-between pt-6 border-t border-slate-800">
          <button onclick="handleStepPrev()" ${state.currentStep === 0 ? 'disabled class="opacity-30 cursor-not-allowed"' : 'class="hover:bg-slate-700"'} class="px-5 py-2.5 rounded-lg bg-slate-800 text-slate-300 font-semibold text-xs transition">
            ← Previous Test
          </button>
          ${!isReview ? `
            <button onclick="handleStepNext()" class="px-6 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-md transition">
              ${state.currentStep === TESTS.length - 1 ? 'Proceed to Review →' : 'Next Test →'}
            </button>
          ` : `
            <button onclick="handleAssessmentSubmit()" id="submit-assessment-btn" class="px-8 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-xl transition glow-neon">
              Submit Assessment & Generate Profile
            </button>
          `}
        </div>
      </div>
    </div>
  `;
}

function updateMeasurement(key, val) { state.measurements[key] = val; }

function prefillDemoAssessment() {
  state.measurements = { sprint_30m: '4.10', broad_jump: '265', shuttle_run: '4.75', reaction_time: '210', sit_and_reach: '22', endurance_run: '2750', balance_test: '45', coordination_drill: '34' };
  renderApp();
}

function handleStepNext() {
  const t = TESTS[state.currentStep];
  const val = parseFloat(state.measurements[t.id]);
  const errBox = document.getElementById('wizard-error');
  if (isNaN(val) || val < t.min || val > t.max) {
    if (errBox) { errBox.innerText = `Please enter a valid measurement between ${t.min} and ${t.max} ${t.unit}.`; errBox.classList.remove('hidden'); }
    return;
  }
  if (errBox) errBox.classList.add('hidden');
  state.currentStep++;
  renderApp();
}

function handleStepPrev() {
  state.currentStep = Math.max(0, state.currentStep - 1);
  renderApp();
}

async function handleAssessmentSubmit() {
  const btn = document.getElementById('submit-assessment-btn');
  if (btn) btn.innerText = 'Calculating Profile & AI Insights...';

  try {
    const payload = {
      sprint_30m: parseFloat(state.measurements.sprint_30m),
      broad_jump: parseFloat(state.measurements.broad_jump),
      shuttle_run: parseFloat(state.measurements.shuttle_run),
      reaction_time: parseFloat(state.measurements.reaction_time),
      sit_and_reach: parseFloat(state.measurements.sit_and_reach),
      endurance_run: parseFloat(state.measurements.endurance_run),
      balance_test: parseFloat(state.measurements.balance_test),
      coordination_drill: parseFloat(state.measurements.coordination_drill)
    };

    if (state.videoAssessmentData) {
      payload.video_assessment = state.videoAssessmentData;
    } else if (state.cameraAssessmentData) {
      payload.camera_assessment = state.cameraAssessmentData;
    }

    const res = await apiCall('/assessments', 'POST', payload);
    state.activeAssessment = res.assessment;
    state.currentStep = 0;
    navigateTo('profile', res.assessment);
  } catch (err) {
    alert('Assessment submission error: ' + err.message);
  }
}

async function handleLoginSubmit(e) {
  e.preventDefault();
  const email = document.getElementById('login-email').value;
  const password = document.getElementById('login-password').value;
  const errBox = document.getElementById('auth-error-box');

  try {
    const res = await apiCall('/auth/login', 'POST', { email, password });
    setAuthToken(res.token);
    state.user = res.user;
    if (res.user.role === 'coach') {
      navigateTo('coach_dashboard');
    } else {
      navigateTo('dashboard');
    }
  } catch (err) {
    errBox.innerText = err.message;
    errBox.classList.remove('hidden');
  }
}

async function handleRegisterSubmit(e) {
  e.preventDefault();
  const isAthlete = state.registrationRole === 'athlete';
  const name = document.getElementById('reg-name').value;
  const email = document.getElementById('reg-email').value;
  const password = document.getElementById('reg-password').value;
  const errBox = document.getElementById('auth-error-box');

  const payload = {
    name, email, password, role: state.registrationRole
  };

  if (isAthlete) {
    payload.age = parseInt(document.getElementById('reg-age').value, 10);
    payload.height = parseFloat(document.getElementById('reg-height').value);
    payload.gender = document.getElementById('reg-gender').value;
    payload.sporting_background = document.getElementById('reg-background').value;
  } else {
    payload.sport = document.getElementById('reg-sport').value;
    payload.organization = document.getElementById('reg-org').value;
    payload.coach_role = document.getElementById('reg-coach-role').value;
  }

  try {
    const res = await apiCall('/auth/register', 'POST', payload);
    setAuthToken(res.token);
    state.user = res.user;
    if (res.user.role === 'coach') {
      navigateTo('coach_dashboard');
    } else {
      navigateTo('dashboard');
    }
  } catch (err) {
    errBox.innerText = err.message;
    errBox.classList.remove('hidden');
  }
}

// -------------------------------------------------------------
// APP MOUNT & INITIALIZATION
// -------------------------------------------------------------

async function renderApp() {
  const container = document.getElementById('view-container');
  if (!container) return;

  switch (state.currentView) {
    case 'landing':
      container.innerHTML = renderLanding();
      break;
    case 'abilities':
      container.innerHTML = renderAbilities();
      break;
    case 'login':
      container.innerHTML = renderLogin();
      break;
    case 'register':
      container.innerHTML = renderRegister();
      break;
    case 'dashboard':
      container.innerHTML = await renderDashboard();
      break;
    case 'coach_dashboard':
      container.innerHTML = await renderCoachDashboard();
      break;
    case 'assessment':
      container.innerHTML = renderAssessment();
      break;
    case 'profile':
      container.innerHTML = renderProfile();
      break;
    default:
      container.innerHTML = renderLanding();
  }
}

// Boot
window.addEventListener('DOMContentLoaded', async () => {
  const token = getAuthToken();
  if (token) {
    try {
      const res = await apiCall('/auth/me');
      state.user = res.user;
    } catch (e) {
      setAuthToken(null);
    }
  }
  updateNavState();
  renderApp();
});
