import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Camera, AlertCircle, RefreshCw, CheckCircle2, VideoOff, ChevronRight, Activity, Eye, ShieldCheck, Video, Edit3 } from 'lucide-react';

/**
 * CameraAssessment Component
 * Real-time MediaPipe Pose computer-vision movement assessment.
 * Evaluates athlete lower-body biomechanics, repetition count, and movement depth.
 */
export default function CameraAssessment({ onComplete, onFallbackToManual, onFallbackToVideo }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const streamRef = useRef(null);
  const poseRef = useRef(null);
  const animFrameIdRef = useRef(null);

  // Status & UI States
  const [initLoading, setInitLoading] = useState(true);
  const [cameraError, setCameraError] = useState(null);
  const [poseDetected, setPoseDetected] = useState(false);
  const [testState, setTestState] = useState('ready'); // 'ready' | 'countdown' | 'in_progress' | 'completed'
  const [countdown, setCountdown] = useState(3);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  // Biomechanical Tracking State
  const [currentKneeAngle, setCurrentKneeAngle] = useState(180);
  const [movementStage, setMovementStage] = useState('standing'); // 'standing' | 'descending' | 'deep_squat' | 'ascending'
  const [repCount, setRepCount] = useState(0);
  const [bestDepthAngle, setBestDepthAngle] = useState(null);
  const [repAngles, setRepAngles] = useState([]);
  const [repFlash, setRepFlash] = useState(false);

  // Internal mutable refs for real-time frame processing
  const trackingRef = useRef({
    stage: 'standing',
    reps: 0,
    minAngleInCurrentRep: 180,
    depthAchieved: false,
    repAnglesList: []
  });

  // Calculate angle between three 2D points (A: hip, B: knee/vertex, C: ankle)
  const calculateAngle = (a, b, c) => {
    const v1 = { x: a.x - b.x, y: a.y - b.y };
    const v2 = { x: c.x - b.x, y: c.y - b.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
    const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);
    if (mag1 === 0 || mag2 === 0) return 180;
    const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
    return (Math.acos(cosTheta) * 180) / Math.PI;
  };

  // Setup camera stream and MediaPipe Pose
  useEffect(() => {
    let isCancelled = false;

    const initMediaPipeAndCamera = async () => {
      setInitLoading(true);
      setCameraError(null);

      // 1. Request camera stream
      try {
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
          throw new Error('Camera access API is not supported on this browser or device.');
        }

        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: 640 },
            height: { ideal: 480 },
            facingMode: 'user'
          },
          audio: false
        });

        if (isCancelled) {
          stream.getTracks().forEach(t => t.stop());
          return;
        }

        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
      } catch (err) {
        console.error('Camera access error:', err);
        if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
          setCameraError('Camera permission was denied. Please allow camera permissions in your browser, or choose another method.');
        } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
          setCameraError('No video camera was detected on this device. Please connect a camera or choose another method.');
        } else {
          setCameraError(err.message || 'Unable to access the camera. You can choose another method.');
        }
        setInitLoading(false);
        return;
      }

      // 2. Load and initialize MediaPipe Pose
      try {
        let PoseConstructor = window.Pose;

        // Dynamic script loader fallback if window.Pose not yet ready
        if (!PoseConstructor) {
          await new Promise((resolve, reject) => {
            const timeout = setTimeout(() => reject(new Error('MediaPipe Pose script loading timed out.')), 8000);
            const script = document.createElement('script');
            script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js';
            script.crossOrigin = 'anonymous';
            script.onload = () => {
              clearTimeout(timeout);
              resolve();
            };
            script.onerror = () => {
              clearTimeout(timeout);
              reject(new Error('Failed to load MediaPipe Pose library from CDN.'));
            };
            document.head.appendChild(script);
          });
          PoseConstructor = window.Pose;
        }

        if (!PoseConstructor) {
          throw new Error('MediaPipe Pose engine could not be initialized.');
        }

        const pose = new PoseConstructor({
          locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
        });

        pose.setOptions({
          modelComplexity: 1,
          smoothLandmarks: true,
          enableSegmentation: false,
          minDetectionConfidence: 0.5,
          minTrackingConfidence: 0.5
        });

        pose.onResults(onPoseResults);
        poseRef.current = pose;

        // Start processing video frames
        let isProcessing = false;
        const processFrame = async () => {
          if (!isCancelled && videoRef.current && videoRef.current.readyState >= 2 && poseRef.current) {
            if (!isProcessing) {
              isProcessing = true;
              try {
                await poseRef.current.send({ image: videoRef.current });
              } catch (e) {
                console.warn('Pose processing frame drop:', e);
              } finally {
                isProcessing = false;
              }
            }
          }
          if (!isCancelled) {
            animFrameIdRef.current = requestAnimationFrame(processFrame);
          }
        };

        animFrameIdRef.current = requestAnimationFrame(processFrame);
        setInitLoading(false);
      } catch (err) {
        console.error('MediaPipe initialization failed:', err);
        setCameraError(`Computer vision initialization issue: ${err.message}. You can continue with video upload or manual input.`);
        setInitLoading(false);
      }
    };

    initMediaPipeAndCamera();

    return () => {
      isCancelled = true;
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(t => t.stop());
      }
      if (poseRef.current && poseRef.current.close) {
        poseRef.current.close();
      }
    };
  }, []);

  // Timer for test duration
  useEffect(() => {
    let timer = null;
    if (testState === 'in_progress') {
      timer = setInterval(() => {
        setElapsedSeconds(prev => prev + 1);
      }, 1000);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [testState]);

  // Handle pose results callback
  const onPoseResults = useCallback((results) => {
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Match canvas dimensions to video
    if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
      canvas.width = video.videoWidth || 640;
      canvas.height = video.videoHeight || 480;
    }

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (!results.poseLandmarks || results.poseLandmarks.length === 0) {
      setPoseDetected(false);
      return;
    }

    setPoseDetected(true);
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
      leftAngle = calculateAngle(leftHip, leftKnee, leftAnkle);
    }
    if (rightHip?.visibility > 0.4 && rightKnee?.visibility > 0.4 && rightAnkle?.visibility > 0.4) {
      rightAngle = calculateAngle(rightHip, rightKnee, rightAnkle);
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
    setCurrentKneeAngle(roundedAngle);

    // Movement test state machine logic
    const tracking = trackingRef.current;
    if (testState === 'in_progress') {
      // 1. Standing stage
      if (activeAngle > 150) {
        if (tracking.stage === 'ascending' && tracking.depthAchieved) {
          // Rep completed!
          tracking.reps += 1;
          tracking.repAnglesList.push(tracking.minAngleInCurrentRep);
          setRepCount(tracking.reps);
          setRepAngles([...tracking.repAnglesList]);
          setBestDepthAngle(prev => prev === null ? tracking.minAngleInCurrentRep : Math.min(prev, tracking.minAngleInCurrentRep));
          
          // Flash animation
          setRepFlash(true);
          setTimeout(() => setRepFlash(false), 600);
        }
        tracking.stage = 'standing';
        tracking.depthAchieved = false;
        tracking.minAngleInCurrentRep = 180;
        setMovementStage('standing');
      }
      // 2. Descending stage
      else if (activeAngle <= 150 && activeAngle > 105) {
        if (tracking.stage === 'standing' || tracking.stage === 'descending') {
          tracking.stage = 'descending';
          setMovementStage('descending');
        } else if (tracking.stage === 'deep_squat' || tracking.stage === 'ascending') {
          tracking.stage = 'ascending';
          setMovementStage('ascending');
        }
      }
      // 3. Deep squat stage reached (threshold <= 105 degrees)
      else if (activeAngle <= 105) {
        tracking.stage = 'deep_squat';
        tracking.depthAchieved = true;
        tracking.minAngleInCurrentRep = Math.min(tracking.minAngleInCurrentRep, roundedAngle);
        setMovementStage('deep_squat');
      }
    }

    // Render skeleton lines on canvas overlay
    drawSkeleton(ctx, lm, canvas.width, canvas.height, roundedAngle, testState === 'in_progress');
  }, [testState]);

  // Draw detected joints and bones
  const drawSkeleton = (ctx, landmarks, width, height, kneeAngle, isTesting) => {
    const connections = [
      [11, 12], // Shoulders
      [11, 13], [13, 15], // Left arm
      [12, 14], [14, 16], // Right arm
      [11, 23], [12, 24], [23, 24], // Torso
      [23, 25], [25, 27], // Left leg
      [24, 26], [26, 28]  // Right leg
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

    // Draw landmark points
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

    // Draw angle tag near knee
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
  };

  // Test Control Handlers
  const handleStartTest = () => {
    setCountdown(3);
    setTestState('countdown');

    let count = 3;
    const interval = setInterval(() => {
      count -= 1;
      if (count > 0) {
        setCountdown(count);
      } else {
        clearInterval(interval);
        trackingRef.current = {
          stage: 'standing',
          reps: 0,
          minAngleInCurrentRep: 180,
          depthAchieved: false,
          repAnglesList: []
        };
        setRepCount(0);
        setBestDepthAngle(null);
        setRepAngles([]);
        setElapsedSeconds(0);
        setTestState('in_progress');
      }
    }, 1000);
  };

  const handleStopTest = () => {
    setTestState('completed');
  };

  const handleRetryTest = () => {
    setTestState('ready');
    setRepCount(0);
    setBestDepthAngle(null);
    setRepAngles([]);
    setElapsedSeconds(0);
    trackingRef.current = {
      stage: 'standing',
      reps: 0,
      minAngleInCurrentRep: 180,
      depthAchieved: false,
      repAnglesList: []
    };
  };

  const handleApplyResult = () => {
    const avgDepth = repAngles.length > 0 
      ? Math.round(repAngles.reduce((a, b) => a + b, 0) / repAngles.length)
      : (bestDepthAngle || 90);

    const cameraPayload = {
      verified: true,
      test_name: 'Squat Movement & Depth Assessment',
      reps: repCount,
      max_depth_angle: bestDepthAngle !== null ? bestDepthAngle : 90,
      avg_depth_angle: avgDepth,
      movement_metric: `${repCount} verified reps (${bestDepthAngle || 90}° peak depth)`,
      verificationMethod: 'mediapipe_camera',
      duration_seconds: elapsedSeconds
    };

    onComplete(cameraPayload);
  };

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-cyan-400 uppercase tracking-wider">
            <Camera className="w-4 h-4" />
            <span>Live Camera Movement Testing</span>
            <span>•</span>
            <span className="text-slate-400">MediaPipe Pose v0.5</span>
          </div>
          <h2 className="text-2xl font-black text-white mt-1">Squat Movement & Depth Assessment</h2>
          <p className="text-xs text-slate-400">
            Real-time automated biomechanical rep counting and joint flexion depth measurement.
          </p>
        </div>

        {/* Live Pose Detection Status Indicator */}
        <div className="flex items-center space-x-3">
          <div className={`px-3 py-1.5 rounded-full border text-xs font-mono font-bold flex items-center space-x-2 ${
            poseDetected
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 glow-neon'
              : 'bg-amber-500/10 border-amber-500/30 text-amber-400'
          }`}>
            <span className={`w-2.5 h-2.5 rounded-full ${poseDetected ? 'bg-emerald-400 animate-pulse' : 'bg-amber-400'}`}></span>
            <span>Pose Detection: {poseDetected ? 'Detected' : 'Not Detected'}</span>
          </div>
        </div>
      </div>

      {/* Error / Fallback Banner if camera or MediaPipe failed */}
      {cameraError && (
        <div className="p-6 rounded-2xl bg-rose-500/10 border border-rose-500/30 text-rose-300 space-y-4">
          <div className="flex items-start space-x-3">
            <AlertCircle className="w-5 h-5 text-rose-400 flex-shrink-0 mt-0.5" />
            <div>
              <h4 className="font-bold text-sm text-white">Camera Unavailable</h4>
              <p className="text-xs text-rose-200 mt-1">{cameraError}</p>
            </div>
          </div>

          <div className="pt-1">
            <span className="text-xs text-slate-300 font-semibold block mb-2 font-mono">
              Choose another assessment method:
            </span>
            <div className="flex flex-wrap gap-3">
              {onFallbackToVideo && (
                <button
                  onClick={onFallbackToVideo}
                  className="bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs px-5 py-2.5 rounded-lg shadow-md transition flex items-center space-x-1.5"
                >
                  <Video className="w-4 h-4" />
                  <span>Upload Video Instead</span>
                </button>
              )}
              <button
                onClick={onFallbackToManual}
                className="bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold text-xs px-5 py-2.5 rounded-lg transition flex items-center space-x-1.5"
              >
                <Edit3 className="w-4 h-4" />
                <span>Enter Result Manually</span>
              </button>
              <button
                onClick={() => window.location.reload()}
                className="bg-slate-900 hover:bg-slate-800 text-slate-400 text-xs px-4 py-2.5 rounded-lg transition flex items-center space-x-1"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Retry Camera</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Camera Viewport & Real-Time Biomechanical HUD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Video + Canvas Viewport */}
        <div className="lg:col-span-8 relative rounded-3xl overflow-hidden bg-slate-950 border border-radar-cardBorder aspect-video shadow-2xl flex items-center justify-center">
          {initLoading && !cameraError && (
            <div className="absolute inset-0 z-20 flex flex-col items-center justify-center bg-slate-950/90 space-y-3 text-slate-300 text-xs font-mono">
              <RefreshCw className="w-8 h-8 animate-spin text-cyan-400" />
              <span>Initializing Camera & Loading MediaPipe Models...</span>
            </div>
          )}

          {/* Video element */}
          <video
            ref={videoRef}
            playsInline
            muted
            className="w-full h-full object-cover transform -scale-x-100"
          />

          {/* Canvas skeleton overlay */}
          <canvas
            ref={canvasRef}
            className="absolute inset-0 w-full h-full object-cover pointer-events-none transform -scale-x-100"
          />

          {/* Countdown Overlay */}
          {testState === 'countdown' && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/70 backdrop-blur-sm">
              <div className="text-8xl font-black font-mono text-cyan-400 animate-ping">
                {countdown}
              </div>
            </div>
          )}

          {/* Live HUD Floating Badges */}
          <div className="absolute top-4 left-4 z-10 space-y-2 pointer-events-none">
            <div className="bg-slate-900/80 backdrop-blur-md border border-slate-700 px-3 py-1.5 rounded-xl text-xs font-mono flex items-center space-x-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span className="text-slate-400">Flexion Angle:</span>
              <span className="text-white font-bold">{currentKneeAngle}°</span>
            </div>

            <div className={`px-3 py-1.5 rounded-xl text-xs font-mono font-bold border backdrop-blur-md uppercase tracking-wider ${
              movementStage === 'deep_squat' 
                ? 'bg-emerald-500/20 border-emerald-400 text-emerald-300'
                : (movementStage === 'descending' || movementStage === 'ascending')
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                  : 'bg-slate-900/80 border-slate-700 text-slate-400'
            }`}>
              {movementStage === 'deep_squat' && '✓ Full Depth (<105°)'}
              {movementStage === 'descending' && '↓ Descending...'}
              {movementStage === 'ascending' && '↑ Ascending...'}
              {movementStage === 'standing' && '• Standing Ready'}
            </div>
          </div>

          {/* Real-Time Rep Counter Floating Badge */}
          <div className="absolute top-4 right-4 z-10 pointer-events-none">
            <div className={`p-4 rounded-2xl bg-slate-900/90 backdrop-blur-md border transition-all text-center min-w-[90px] ${
              repFlash 
                ? 'border-emerald-400 scale-110 shadow-lg shadow-emerald-500/30' 
                : 'border-slate-700'
            }`}>
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-widest block">Reps</span>
              <span className={`text-4xl font-black font-mono leading-none ${
                repFlash ? 'text-emerald-400' : 'text-white'
              }`}>
                {repCount}
              </span>
            </div>
          </div>

          {/* Athlete Framing Helper Hint if no pose detected */}
          {!poseDetected && !initLoading && !cameraError && (
            <div className="absolute bottom-4 inset-x-4 z-10 p-3 rounded-xl bg-slate-900/85 backdrop-blur-md border border-amber-500/30 text-amber-300 text-center text-xs font-mono">
              ⚠️ Step back until your full body (head to ankles) is inside camera view.
            </div>
          )}
        </div>

        {/* Instructions & Test Status Panel */}
        <div className="lg:col-span-4 space-y-6">
          {/* Instructions Card */}
          <div className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-cyan-400 font-mono">
              Standard Camera Protocol
            </h3>
            <ul className="text-xs text-slate-300 space-y-2.5 leading-relaxed">
              <li className="flex items-start space-x-2">
                <span className="text-cyan-400 font-bold">•</span>
                <span><strong>Full Body View:</strong> Position your device so your head, hips, knees, and feet are visible.</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-cyan-400 font-bold">•</span>
                <span><strong>Adequate Lighting:</strong> Face the light source for high landmark detection confidence.</span>
              </li>
              <li className="flex items-start space-x-2">
                <span className="text-cyan-400 font-bold">•</span>
                <span><strong>Squat Execution:</strong> Descend smoothly until knee angle drops below 105° (thighs parallel), then stand upright.</span>
              </li>
            </ul>

            {/* Privacy Note */}
            <div className="pt-2 border-t border-slate-800 flex items-start space-x-2 text-[11px] text-slate-500 leading-normal">
              <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
              <span>Camera processing is used only for this assessment. Video is processed locally in the browser and is not stored.</span>
            </div>
          </div>

          {/* Metrics & Results Card */}
          <div className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
            <span className="text-xs font-mono text-slate-400 uppercase tracking-wider block">Live Test Metrics</span>
            
            <div className="grid grid-cols-2 gap-3 text-center">
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 font-mono uppercase block">Reps Counted</span>
                <span className="text-2xl font-black font-mono text-cyan-400">{repCount}</span>
              </div>
              <div className="p-3 rounded-xl bg-slate-900 border border-slate-800">
                <span className="text-[10px] text-slate-400 font-mono uppercase block">Peak Depth</span>
                <span className="text-2xl font-black font-mono text-emerald-400">
                  {bestDepthAngle !== null ? `${bestDepthAngle}°` : '—'}
                </span>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 text-xs font-mono space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Duration:</span>
                <span className="text-white font-bold">{elapsedSeconds}s</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Movement Target:</span>
                <span className="text-emerald-400">≤ 105° Knee Angle</span>
              </div>
              <div className="flex justify-between text-slate-400">
                <span>Status:</span>
                <span className="capitalize text-cyan-400 font-bold">{testState.replace('_', ' ')}</span>
              </div>
            </div>

            {/* Actions */}
            <div className="pt-2 space-y-2">
              {testState === 'ready' && (
                <button
                  onClick={handleStartTest}
                  disabled={!poseDetected}
                  className={`w-full py-3.5 rounded-xl font-extrabold text-sm transition shadow-lg flex items-center justify-center space-x-2 ${
                    poseDetected
                      ? 'bg-cyan-500 hover:bg-cyan-400 text-slate-950 glow-cyan cursor-pointer'
                      : 'bg-slate-800 text-slate-500 cursor-not-allowed border border-slate-700'
                  }`}
                >
                  <span>{poseDetected ? 'Start Test' : 'Stand in View to Start'}</span>
                </button>
              )}

              {testState === 'in_progress' && (
                <button
                  onClick={handleStopTest}
                  className="w-full bg-rose-500 hover:bg-rose-400 text-white font-extrabold text-sm py-3.5 rounded-xl shadow-lg transition"
                >
                  Stop Test
                </button>
              )}

              {testState === 'completed' && (
                <div className="space-y-2">
                  <button
                    onClick={handleApplyResult}
                    className="w-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm py-3.5 rounded-xl shadow-xl transition flex items-center justify-center space-x-2 glow-neon"
                  >
                    <span>Apply Result & Continue Assessment</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                  <button
                    onClick={handleRetryTest}
                    className="w-full bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs py-2.5 rounded-xl border border-slate-700 transition flex items-center justify-center space-x-1"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                    <span>Retry Test</span>
                  </button>
                </div>
              )}

              <div className="pt-1 flex gap-2">
                {onFallbackToVideo && (
                  <button
                    onClick={onFallbackToVideo}
                    className="flex-1 text-slate-400 hover:text-purple-400 text-xs py-2 text-center transition font-mono"
                  >
                    🎥 Upload Video Instead
                  </button>
                )}
                <button
                  onClick={onFallbackToManual}
                  className="flex-1 text-slate-400 hover:text-slate-200 text-xs py-2 text-center transition font-mono"
                >
                  ✏️ Enter Manually
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
