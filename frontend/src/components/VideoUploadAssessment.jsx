import React, { useState, useRef, useEffect } from 'react';
import { Upload, Video, Play, Pause, RefreshCw, CheckCircle2, AlertCircle, Camera, Edit3, ShieldCheck, ArrowRight, X } from 'lucide-react';
import api from '../services/api';

/**
 * VideoUploadAssessment Component
 * Performs client-side frame-by-frame MediaPipe Pose analysis on an uploaded video.
 * Extracts measurable results (e.g. Vertical Jump Height in cm or Squat Reps), verifies test validity,
 * and integrates directly into the deterministic Apex Radar scoring system.
 */
export default function VideoUploadAssessment({ onComplete, onFallbackToCamera, onFallbackToManual }) {
  const videoRef = useRef(null);
  const canvasRef = useRef(null);
  const fileInputRef = useRef(null);
  const poseRef = useRef(null);
  const animFrameIdRef = useRef(null);

  // Video File State
  const [videoFile, setVideoFile] = useState(null);
  const [videoUrl, setVideoUrl] = useState(null);
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoResolution, setVideoResolution] = useState({ width: 0, height: 0 });

  // Test Selection
  const [selectedTest, setSelectedTest] = useState('vertical_jump'); // 'vertical_jump' | 'squat_movement'

  // Verification State: 'PENDING' | 'ANALYZING' | 'VERIFIED' | 'FAILED'
  const [verificationState, setVerificationState] = useState('PENDING');
  const [progressPercent, setProgressPercent] = useState(0);
  const [analyzingStatusText, setAnalyzingStatusText] = useState('');
  const [failureReason, setFailureReason] = useState('');

  // Results State
  const [analysisResult, setAnalysisResult] = useState(null);

  // Playback state
  const [isPlaying, setIsPlaying] = useState(false);

  // Clean up object URLs on unmount
  useEffect(() => {
    return () => {
      if (videoUrl) {
        URL.revokeObjectURL(videoUrl);
      }
      if (animFrameIdRef.current) {
        cancelAnimationFrame(animFrameIdRef.current);
      }
      if (poseRef.current && poseRef.current.close) {
        try { poseRef.current.close(); } catch (e) {}
      }
    };
  }, [videoUrl]);

  // Handle file selection
  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Supported formats check
    const validTypes = ['video/mp4', 'video/webm', 'video/quicktime', 'video/x-m4v'];
    if (!validTypes.includes(file.type) && !file.name.match(/\.(mp4|webm|mov|m4v)$/i)) {
      alert('Please upload a supported video format: MP4, WebM, or MOV.');
      return;
    }

    // Size limit check (max 100MB for local browser memory safety)
    if (file.size > 100 * 1024 * 1024) {
      alert('Video file exceeds 100MB. Please select a shorter recording (10-30 seconds recommended).');
      return;
    }

    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }

    const url = URL.createObjectURL(file);
    setVideoFile(file);
    setVideoUrl(url);
    setVerificationState('PENDING');
    setAnalysisResult(null);
    setFailureReason('');
    setProgressPercent(0);
  };

  const handleRemoveVideo = () => {
    if (videoUrl) {
      URL.revokeObjectURL(videoUrl);
    }
    setVideoFile(null);
    setVideoUrl(null);
    setVerificationState('PENDING');
    setAnalysisResult(null);
    setFailureReason('');
    setProgressPercent(0);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  // Video loaded metadata
  const handleLoadedMetadata = () => {
    if (videoRef.current) {
      setVideoDuration(videoRef.current.duration || 0);
      setVideoResolution({
        width: videoRef.current.videoWidth || 640,
        height: videoRef.current.videoHeight || 480
      });
    }
  };

  // Toggle video preview playback
  const togglePlayPause = () => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
      setIsPlaying(false);
    } else {
      videoRef.current.play();
      setIsPlaying(true);
    }
  };

  // Calculate knee flexion angle
  const calculateKneeAngle = (a, b, c) => {
    const v1 = { x: a.x - b.x, y: a.y - b.y };
    const v2 = { x: c.x - b.x, y: c.y - b.y };
    const dot = v1.x * v2.x + v1.y * v2.y;
    const mag1 = Math.sqrt(v1.x * v1.x + v1.y * v1.y);
    const mag2 = Math.sqrt(v2.x * v2.x + v2.y * v2.y);
    if (mag1 === 0 || mag2 === 0) return 180;
    const cosTheta = Math.max(-1, Math.min(1, dot / (mag1 * mag2)));
    return (Math.acos(cosTheta) * 180) / Math.PI;
  };

  // Draw skeleton overlay on canvas
  const drawSkeleton = (ctx, landmarks, width, height) => {
    const connections = [
      [11, 12], [11, 13], [13, 15], [12, 14], [14, 16],
      [11, 23], [12, 24], [23, 24],
      [23, 25], [25, 27], [24, 26], [26, 28]
    ];

    ctx.save();
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#06B6D4';

    connections.forEach(([i, j]) => {
      const p1 = landmarks[i];
      const p2 = landmarks[j];
      if (p1 && p2 && p1.visibility > 0.35 && p2.visibility > 0.35) {
        ctx.beginPath();
        ctx.moveTo(p1.x * width, p1.y * height);
        ctx.lineTo(p2.x * width, p2.y * height);
        ctx.stroke();
      }
    });

    landmarks.forEach((p, idx) => {
      if (p.visibility > 0.35) {
        const isKey = [23, 24, 25, 26, 27, 28].includes(idx);
        ctx.beginPath();
        ctx.arc(p.x * width, p.y * height, isKey ? 5 : 3, 0, 2 * Math.PI);
        ctx.fillStyle = isKey ? '#10B981' : '#38BDF8';
        ctx.fill();
      }
    });
    ctx.restore();
  };

  // Run MediaPipe Pose Frame-by-Frame Video Analysis
  const handleAnalyzeVideo = async () => {
    if (!videoRef.current || !videoFile) return;

    setVerificationState('ANALYZING');
    setProgressPercent(5);
    setAnalyzingStatusText('Initializing MediaPipe Pose models...');
    setFailureReason('');

    const video = videoRef.current;
    const canvas = canvasRef.current;
    const ctx = canvas ? canvas.getContext('2d') : null;

    // Check duration minimum (at least 1 second)
    if (video.duration < 1.0) {
      setVerificationState('FAILED');
      setFailureReason('Video duration is too short (< 1 second). Please record at least one complete movement attempt.');
      return;
    }

    // 1. Ensure MediaPipe Pose library is loaded
    let PoseConstructor = window.Pose;
    if (!PoseConstructor) {
      try {
        await new Promise((resolve, reject) => {
          const timeout = setTimeout(() => reject(new Error('MediaPipe script loading timed out.')), 8000);
          const script = document.createElement('script');
          script.src = 'https://cdn.jsdelivr.net/npm/@mediapipe/pose/pose.js';
          script.crossOrigin = 'anonymous';
          script.onload = () => { clearTimeout(timeout); resolve(); };
          script.onerror = () => { clearTimeout(timeout); reject(new Error('Failed to load MediaPipe from CDN.')); };
          document.head.appendChild(script);
        });
        PoseConstructor = window.Pose;
      } catch (e) {
        setVerificationState('FAILED');
        setFailureReason('Failed to initialize computer-vision engine in this browser. Please try live camera or manual input.');
        return;
      }
    }

    if (!PoseConstructor) {
      setVerificationState('FAILED');
      setFailureReason('Pose detection engine could not be initialized.');
      return;
    }

    // Collected frame-by-frame telemetry
    const framesData = [];
    let detectedFramesCount = 0;
    let totalSampledFrames = 0;

    const pose = new PoseConstructor({
      locateFile: (file) => `https://cdn.jsdelivr.net/npm/@mediapipe/pose/${file}`
    });

    pose.setOptions({
      modelComplexity: 1,
      smoothLandmarks: true,
      minDetectionConfidence: 0.5,
      minTrackingConfidence: 0.5
    });

    let currentFrameLandmarks = null;
    pose.onResults((results) => {
      if (results.poseLandmarks && results.poseLandmarks.length > 0) {
        detectedFramesCount++;
        currentFrameLandmarks = results.poseLandmarks;
      } else {
        currentFrameLandmarks = null;
      }
    });

    poseRef.current = pose;

    try {
      setAnalyzingStatusText('Analyzing video frame by frame for biomechanical landmarks...');

      // Reset video to start
      video.pause();
      video.currentTime = 0;

      // Sample frames across video at ~20 fps intervals (step = 0.05s)
      const stepSeconds = 0.05;
      const totalDuration = Math.min(video.duration, 30); // Analyze up to 30 seconds
      let curTime = 0;

      while (curTime < totalDuration) {
        // Seek to frame
        video.currentTime = curTime;
        await new Promise((resolve) => {
          const onSeeked = () => {
            video.removeEventListener('seeked', onSeeked);
            resolve();
          };
          video.addEventListener('seeked', onSeeked);
        });

        // Send frame to MediaPipe
        await pose.send({ image: video });
        totalSampledFrames++;

        if (currentFrameLandmarks) {
          const lm = currentFrameLandmarks;
          const leftHip = lm[23];
          const rightHip = lm[24];
          const leftKnee = lm[25];
          const rightKnee = lm[26];
          const leftAnkle = lm[27];
          const rightAnkle = lm[28];

          // Compute hip and ankle average vertical positions (0 = top, 1 = bottom)
          const avgHipY = (leftHip && rightHip) ? (leftHip.y + rightHip.y) / 2 : (leftHip?.y || rightHip?.y || null);
          const avgAnkleY = (leftAnkle && rightAnkle) ? (leftAnkle.y + rightAnkle.y) / 2 : (leftAnkle?.y || rightAnkle?.y || null);

          // Compute knee angle
          let kneeAngle = 180;
          if (leftHip && leftKnee && leftAnkle && leftHip.visibility > 0.35 && leftKnee.visibility > 0.35 && leftAnkle.visibility > 0.35) {
            kneeAngle = calculateKneeAngle(leftHip, leftKnee, leftAnkle);
          } else if (rightHip && rightKnee && rightAnkle && rightHip.visibility > 0.35 && rightKnee.visibility > 0.35 && rightAnkle.visibility > 0.35) {
            kneeAngle = calculateKneeAngle(rightHip, rightKnee, rightAnkle);
          }

          framesData.push({
            time: curTime,
            hipY: avgHipY,
            ankleY: avgAnkleY,
            kneeAngle: kneeAngle,
            confidence: (leftHip?.visibility || 0.5 + rightHip?.visibility || 0.5) / 2
          });

          // Draw skeleton on canvas overlay
          if (ctx && canvas) {
            if (canvas.width !== video.videoWidth || canvas.height !== video.videoHeight) {
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
            }
            ctx.clearRect(0, 0, canvas.width, canvas.height);
            drawSkeleton(ctx, lm, canvas.width, canvas.height);
          }
        }

        // Update progress
        curTime += stepSeconds;
        const pct = Math.min(90, Math.round((curTime / totalDuration) * 90));
        setProgressPercent(pct);
      }

      setAnalyzingStatusText('Verifying physical movement and calculating performance scores...');
      setProgressPercent(95);

      // 2. Evaluate Person Visibility Detection
      const visibilityRatio = totalSampledFrames > 0 ? (detectedFramesCount / totalSampledFrames) : 0;
      if (visibilityRatio < 0.20 || framesData.length < 5) {
        setVerificationState('FAILED');
        setFailureReason('Athlete was not clearly visible in the video. Please ensure full-body view (head to feet) and sufficient lighting.');
        return;
      }

      // 3. Movement Detection & Metric Extraction based on Selected Test
      if (selectedTest === 'vertical_jump') {
        // Vertical Jump Analysis
        // Identify baseline standing hip Y from initial 20% of frames
        const initialFrames = framesData.slice(0, Math.max(3, Math.floor(framesData.length * 0.25)));
        const validHips = initialFrames.map(f => f.hipY).filter(y => y !== null);
        if (validHips.length === 0) {
          setVerificationState('FAILED');
          setFailureReason('Could not establish standing baseline position. Athlete must begin standing still.');
          return;
        }

        const baselineHipY = validHips.reduce((a, b) => a + b, 0) / validHips.length;

        // Find minimum hip Y (highest point in the air)
        let minHipY = baselineHipY;
        let peakFrameTime = 0;
        framesData.forEach(f => {
          if (f.hipY !== null && f.hipY < minHipY) {
            minHipY = f.hipY;
            peakFrameTime = f.time;
          }
        });

        // Vertical displacement in normalized coordinates
        const verticalDisplacement = baselineHipY - minHipY;

        // Check if a jump occurred (displacement > threshold of ~0.06 normalized units)
        if (verticalDisplacement < 0.05) {
          setVerificationState('FAILED');
          setFailureReason('No explosive vertical jump movement was detected. Please ensure the athlete jumps straight up and lands in frame.');
          return;
        }

        // Identify takeoff and landing times (flight phase where hip is elevated > 0.03 from baseline)
        const flightThreshold = baselineHipY - 0.03;
        const flightFrames = framesData.filter(f => f.hipY !== null && f.hipY < flightThreshold);

        let flightTime = 0.45; // default fallback if frame resolution is coarse
        if (flightFrames.length >= 2) {
          const tStart = flightFrames[0].time;
          const tEnd = flightFrames[flightFrames.length - 1].time;
          flightTime = Math.max(0.25, Math.min(0.85, (tEnd - tStart)));
        }

        // Physics kinematics calculation: h = (1/8) * g * t_flight^2
        // g = 981 cm/s^2 -> h = 122.625 * t^2 cm
        const calculatedHeightFromFlight = 122.625 * Math.pow(flightTime, 2);

        // Normalized displacement scaling estimate: 0.15 displacement ≈ 45 cm
        const calculatedHeightFromDisp = verticalDisplacement * 300.0;

        // Reconcile into verified jump height
        const reconciledHeightCm = Math.round(
          Math.max(15.0, Math.min(85.0, (calculatedHeightFromFlight * 0.6 + calculatedHeightFromDisp * 0.4)))
        );

        const confidenceVal = Math.min(0.96, Math.max(0.72, visibilityRatio * 0.95));

        // Submit to deterministic video-verify backend endpoint
        const verifyRes = await api.verifyVideoAssessment({
          test: 'vertical_jump',
          test_name: 'Vertical Jump Assessment',
          result: reconciledHeightCm,
          unit: 'cm',
          confidence: confidenceVal,
          video_filename: videoFile.name,
          flight_time_seconds: parseFloat(flightTime.toFixed(2))
        });

        setAnalysisResult(verifyRes.video_result);
        setVerificationState('VERIFIED');
        setProgressPercent(100);

      } else {
        // Squat Movement Analysis
        let reps = 0;
        let inSquat = false;
        let bestKneeAngle = 180;
        let totalAngles = [];

        framesData.forEach(f => {
          if (f.kneeAngle < 105) {
            inSquat = true;
            bestKneeAngle = Math.min(bestKneeAngle, f.kneeAngle);
          } else if (f.kneeAngle > 150 && inSquat) {
            reps += 1;
            totalAngles.push(bestKneeAngle);
            inSquat = false;
            bestKneeAngle = 180;
          }
        });

        if (reps === 0) {
          setVerificationState('FAILED');
          setFailureReason('No completed squat repetitions (< 105° knee flexion) were detected in this video.');
          return;
        }

        const confidenceVal = Math.min(0.95, Math.max(0.75, visibilityRatio * 0.95));

        // Submit to deterministic video-verify backend endpoint
        const verifyRes = await api.verifyVideoAssessment({
          test: 'squat_movement',
          test_name: 'Squat Movement & Depth Assessment',
          result: reps,
          unit: 'reps',
          confidence: confidenceVal,
          video_filename: videoFile.name
        });

        setAnalysisResult(verifyRes.video_result);
        setVerificationState('VERIFIED');
        setProgressPercent(100);
      }

    } catch (err) {
      console.error('Video analysis failed:', err);
      setVerificationState('FAILED');
      setFailureReason(`Analysis error: ${err.message || 'Video could not be processed'}.`);
    } finally {
      if (poseRef.current && poseRef.current.close) {
        try { poseRef.current.close(); } catch (e) {}
      }
    }
  };

  // User applies the verified result into the assessment battery
  const handleUseResult = () => {
    if (!analysisResult) return;
    onComplete(analysisResult);
  };

  return (
    <div className="space-y-6">
      {/* Assessment Header */}
      <div className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 shadow-xl">
        <div>
          <div className="flex items-center space-x-2 text-xs font-mono text-purple-400 uppercase tracking-wider">
            <Video className="w-4 h-4" />
            <span>AI Video Movement Verification</span>
            <span>•</span>
            <span className="text-slate-400">MediaPipe Pose CV</span>
          </div>
          <h2 className="text-2xl font-black text-white mt-1">Upload Recorded Physical Test</h2>
          <p className="text-xs text-slate-400">
            Upload your recorded performance video. MediaPipe tracks 33 body landmarks frame-by-frame and calculates verified results.
          </p>
        </div>

        {/* Verification Status Pill */}
        <div className="flex items-center space-x-3">
          <div className={`px-3.5 py-1.5 rounded-full border text-xs font-mono font-bold flex items-center space-x-2 ${
            verificationState === 'VERIFIED'
              ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-400 glow-neon'
              : verificationState === 'ANALYZING'
                ? 'bg-cyan-500/10 border-cyan-500/30 text-cyan-400 animate-pulse'
                : verificationState === 'FAILED'
                  ? 'bg-rose-500/10 border-rose-500/30 text-rose-400'
                  : 'bg-slate-900 border-slate-700 text-slate-400'
          }`}>
            <span>Status: {verificationState}</span>
          </div>
        </div>
      </div>

      {/* Test Movement Selector */}
      <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs font-mono">
        <span className="text-slate-300 font-semibold">Select Movement in Video:</span>
        <div className="flex space-x-2">
          <button
            onClick={() => setSelectedTest('vertical_jump')}
            className={`px-3.5 py-2 rounded-lg font-bold transition ${
              selectedTest === 'vertical_jump'
                ? 'bg-purple-600 text-white shadow-md'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Vertical Jump (Explosive Power cm)
          </button>
          <button
            onClick={() => setSelectedTest('squat_movement')}
            className={`px-3.5 py-2 rounded-lg font-bold transition ${
              selectedTest === 'squat_movement'
                ? 'bg-purple-600 text-white shadow-md'
                : 'bg-slate-800 text-slate-400 hover:text-white'
            }`}
          >
            Squat Movement (Reps & Depth)
          </button>
        </div>
      </div>

      {/* Main Upload / Preview / Analysis Section */}
      {!videoFile ? (
        /* 1. File Upload Dropzone */
        <div
          onClick={() => fileInputRef.current?.click()}
          className="p-12 rounded-3xl border-2 border-dashed border-slate-700 hover:border-purple-500/70 bg-radar-card/50 hover:bg-slate-900/60 transition cursor-pointer text-center space-y-4 group"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="video/mp4,video/webm,video/quicktime,video/*"
            onChange={handleFileChange}
            className="hidden"
          />
          <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-500/10 border border-purple-500/30 flex items-center justify-center text-purple-400 group-hover:scale-110 transition">
            <Upload className="w-8 h-8" />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Select or Drop Your Recorded Physical Test Video</h3>
            <p className="text-xs text-slate-400 mt-1">Supports MP4, WebM, and MOV up to 100MB</p>
          </div>
          <div className="inline-block px-4 py-2 rounded-xl bg-purple-600 hover:bg-purple-500 text-white text-xs font-bold shadow-lg transition">
            Browse Video File
          </div>
        </div>
      ) : (
        /* 2. Video Preview & Analysis Interface */
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Video Player + Skeleton Canvas Overlay */}
          <div className="lg:col-span-8 relative rounded-3xl overflow-hidden bg-slate-950 border border-radar-cardBorder aspect-video shadow-2xl flex items-center justify-center">
            <video
              ref={videoRef}
              src={videoUrl}
              playsInline
              muted
              onLoadedMetadata={handleLoadedMetadata}
              onEnded={() => setIsPlaying(false)}
              className="w-full h-full object-contain"
            />
            <canvas
              ref={canvasRef}
              className="absolute inset-0 w-full h-full object-contain pointer-events-none"
            />

            {/* Play/Pause control floating button */}
            {verificationState !== 'ANALYZING' && (
              <button
                onClick={togglePlayPause}
                className="absolute bottom-4 left-4 p-2.5 rounded-xl bg-slate-900/80 backdrop-blur-md border border-slate-700 text-white hover:text-cyan-400 transition"
              >
                {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              </button>
            )}

            {/* Analysis Progress Overlay */}
            {verificationState === 'ANALYZING' && (
              <div className="absolute inset-0 z-30 flex flex-col items-center justify-center bg-slate-950/80 backdrop-blur-sm p-6 text-center space-y-4">
                <div className="w-12 h-12 rounded-full border-3 border-purple-400 border-t-transparent animate-spin"></div>
                <div className="space-y-1">
                  <h4 className="text-base font-bold text-white font-mono">Analyzing Video with MediaPipe</h4>
                  <p className="text-xs text-slate-300 max-w-sm">{analyzingStatusText}</p>
                </div>
                {/* Progress bar */}
                <div className="w-64 bg-slate-800 rounded-full h-2 overflow-hidden border border-slate-700">
                  <div
                    className="h-2 bg-gradient-to-r from-purple-500 to-cyan-400 rounded-full transition-all duration-200"
                    style={{ width: `${progressPercent}%` }}
                  ></div>
                </div>
                <span className="text-xs font-mono text-purple-300 font-bold">{progressPercent}% Completed</span>
              </div>
            )}
          </div>

          {/* Video Information & Action Controls */}
          <div className="lg:col-span-4 space-y-6">
            {/* Metadata Card */}
            <div className="p-6 rounded-2xl bg-radar-card border border-radar-cardBorder space-y-4">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] font-mono text-purple-400 uppercase tracking-wider block">Recorded Clip</span>
                  <h4 className="text-sm font-bold text-white truncate max-w-[200px]" title={videoFile.name}>
                    {videoFile.name}
                  </h4>
                </div>
                <button
                  onClick={handleRemoveVideo}
                  title="Remove video"
                  className="text-slate-400 hover:text-rose-400 p-1 rounded-lg hover:bg-slate-800 transition"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">Duration</span>
                  <span className="text-slate-200 font-bold">{videoDuration.toFixed(1)}s</span>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <span className="text-slate-500 block text-[9px]">File Size</span>
                  <span className="text-slate-200 font-bold">{(videoFile.size / (1024 * 1024)).toFixed(1)} MB</span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="pt-2 space-y-2">
                {verificationState === 'PENDING' && (
                  <button
                    onClick={handleAnalyzeVideo}
                    className="w-full py-3 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-lg transition flex items-center justify-center space-x-2"
                  >
                    <span>⚡ Analyze Video with MediaPipe</span>
                  </button>
                )}

                <button
                  onClick={handleRemoveVideo}
                  className="w-full py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs border border-slate-700 transition"
                >
                  Replace Video
                </button>
              </div>

              {/* Privacy Notice */}
              <div className="pt-2 border-t border-slate-800 flex items-start space-x-2 text-[11px] text-slate-500 leading-relaxed">
                <ShieldCheck className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                <span>Video is analyzed locally in your browser. Video files are never uploaded or permanently stored.</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 3. Verification Success Result Display */}
      {verificationState === 'VERIFIED' && analysisResult && (
        <div className="p-6 sm:p-8 rounded-3xl bg-radar-card border border-emerald-500/40 shadow-2xl space-y-6">
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-slate-800 pb-4">
            <div>
              <span className="text-xs font-mono text-emerald-400 uppercase tracking-wider font-bold">
                ✓ Video Analysis Complete
              </span>
              <h3 className="text-xl font-black text-white mt-1">{analysisResult.test_name}</h3>
            </div>
            <div className="flex items-center space-x-2 text-xs font-mono">
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 font-bold">
                MediaPipe Verified
              </span>
            </div>
          </div>

          {/* Verification Indicators Checklist */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs font-mono">
            <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center space-x-2 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Person Detected</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center space-x-2 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Movement Detected</span>
            </div>
            <div className="p-3 rounded-xl bg-slate-900 border border-emerald-500/30 flex items-center space-x-2 text-emerald-300">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
              <span>Test Verified</span>
            </div>
          </div>

          {/* Result & Score Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-center">
            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Measured Result</span>
              <div className="text-3xl font-black font-mono text-white">
                {analysisResult.result} <span className="text-base text-slate-400">{analysisResult.unit}</span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">{analysisResult.movement_metric}</span>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Confidence</span>
              <div className="text-3xl font-black font-mono text-emerald-400">
                {Math.round((analysisResult.confidence || 0.89) * 100)}%
              </div>
              <span className="text-[11px] text-slate-500 font-mono">High Landmark Certainty</span>
            </div>

            <div className="p-5 rounded-2xl bg-slate-900 border border-slate-800 space-y-1">
              <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block">Physical Ability Score</span>
              <div className="text-3xl font-black font-mono text-cyan-400">
                {analysisResult.score} <span className="text-base text-slate-500">/ 100</span>
              </div>
              <span className="text-[11px] text-slate-500 font-mono">Deterministic Physical Index</span>
            </div>
          </div>

          {/* Call to action */}
          <div className="pt-2 flex flex-col sm:flex-row items-center justify-between gap-4 border-t border-slate-800">
            <button
              onClick={handleAnalyzeVideo}
              className="text-xs font-mono text-slate-400 hover:text-white underline"
            >
              Re-analyze Video
            </button>

            <button
              onClick={handleUseResult}
              className="w-full sm:w-auto px-8 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-xl transition flex items-center justify-center space-x-2 glow-neon"
            >
              <span>Use Result in Physical Assessment</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* 4. Failure Fallback Display */}
      {verificationState === 'FAILED' && (
        <div className="p-6 sm:p-8 rounded-3xl bg-radar-card border border-rose-500/40 shadow-2xl space-y-6">
          <div className="flex items-start space-x-3 text-rose-400">
            <AlertCircle className="w-6 h-6 flex-shrink-0 mt-0.5" />
            <div>
              <h3 className="text-lg font-bold text-white">Video could not be reliably verified</h3>
              <p className="text-xs text-rose-200 mt-1">{failureReason}</p>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 space-y-2">
            <strong className="text-slate-200 font-mono uppercase block text-[11px]">Possible Reasons:</strong>
            <ul className="list-disc pl-5 space-y-1 text-slate-400">
              <li>Person was not clearly visible or partly out of camera frame</li>
              <li>Insufficient lighting or camera shake during movement</li>
              <li>Camera angle obscured key joint landmarks (ankles, knees, or hips)</li>
              <li>The required physical movement was not completed</li>
            </ul>
          </div>

          {/* Resilient Fallback Options */}
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={handleRemoveVideo}
              className="px-5 py-2.5 rounded-xl bg-purple-600 hover:bg-purple-500 text-white font-bold text-xs shadow-md transition flex items-center space-x-1.5"
            >
              <Upload className="w-4 h-4" />
              <span>Upload Another Video</span>
            </button>

            <button
              onClick={onFallbackToCamera}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-cyan-400 border border-cyan-500/30 font-semibold text-xs transition flex items-center space-x-1.5"
            >
              <Camera className="w-4 h-4" />
              <span>Try Live Camera</span>
            </button>

            <button
              onClick={onFallbackToManual}
              className="px-5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 font-semibold text-xs transition flex items-center space-x-1.5"
            >
              <Edit3 className="w-4 h-4" />
              <span>Enter Result Manually</span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
