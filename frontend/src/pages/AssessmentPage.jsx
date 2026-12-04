import React, { useState } from 'react';
import api from '../services/api';
import CameraAssessment from '../components/CameraAssessment';
import VideoUploadAssessment from '../components/VideoUploadAssessment';
import { Camera, Video, Edit3, CheckCircle2, AlertCircle, ArrowLeft, ArrowRight, RefreshCw } from 'lucide-react';

const TESTS = [
  {
    id: 'sprint_30m',
    name: '30m Sprint',
    attribute: 'Speed',
    measures: 'Maximum linear acceleration, ground reaction force, and peak velocity.',
    instructions: 'From a stationary 2-point stance behind the starting line, accelerate at 100% effort through the 30-meter timing gate. Record the time in seconds.',
    unit: 'seconds (s)',
    placeholder: 'e.g. 4.15',
    min: 2.5,
    max: 15.0,
    step: '0.01',
    benchmarkHelp: 'Elite: ~3.7s | Solid: ~4.3s | Average: ~4.9s'
  },
  {
    id: 'broad_jump',
    name: 'Standing Broad Jump',
    attribute: 'Explosive Power',
    measures: 'Lower-body horizontal explosive force, hip extension, and aerial impulse.',
    instructions: 'Stand behind the line with feet shoulder-width apart. Swing arms and explode forward into a two-footed landing. Measure distance from the start line to the back of the rear heel.',
    unit: 'centimeters (cm)',
    placeholder: 'e.g. 265',
    min: 30,
    max: 420,
    step: '1',
    benchmarkHelp: 'Elite: 290+ cm | Solid: ~240 cm | Average: ~195 cm'
  },
  {
    id: 'shuttle_run',
    name: 'Shuttle Run / T-Test',
    attribute: 'Agility',
    measures: 'Deceleration capacity, lateral re-acceleration, and multi-directional changes.',
    instructions: 'Sprint 10m forward, touch the line with your hand, turn 180 degrees and sprint back to the origin. Repeat for the prescribed shuttle cycle. Record total elapsed time.',
    unit: 'seconds (s)',
    placeholder: 'e.g. 4.80',
    min: 3.5,
    max: 25.0,
    step: '0.01',
    benchmarkHelp: 'Elite: ~4.2s | Solid: ~5.0s | Average: ~5.8s'
  },
  {
    id: 'reaction_time',
    name: 'Reaction Time Test',
    attribute: 'Reaction Time',
    measures: 'Afferent visual sensory perception and motor response latency.',
    instructions: 'Using a standardized visual or audio trigger reaction timer (or ruler drop test converted to latency), record the athlete’s response latency in milliseconds.',
    unit: 'milliseconds (ms)',
    placeholder: 'e.g. 210',
    min: 90,
    max: 1200,
    step: '1',
    benchmarkHelp: 'Elite: ~160ms | Solid: ~220ms | Average: ~290ms'
  },
  {
    id: 'sit_and_reach',
    name: 'Sit-and-Reach Test',
    attribute: 'Flexibility',
    measures: 'Posterior chain mobility, lumbar spine compliance, and hamstring flexibility.',
    instructions: 'Sit on the floor with legs extended flat against the test box. Reach forward smoothly with both hands as far as possible along the measuring scale and hold for 2 seconds.',
    unit: 'centimeters (cm)',
    placeholder: 'e.g. 22',
    min: -30,
    max: 60,
    step: '0.5',
    benchmarkHelp: 'Elite: 32+ cm | Solid: ~20 cm | Average: ~8 cm'
  },
  {
    id: 'endurance_run',
    name: 'Timed Standard Run',
    attribute: 'Endurance',
    measures: 'Aerobic power, VO2 max capacity, and cardiovascular muscular stamina.',
    instructions: 'Complete the standardized 12-minute Cooper run or equivalent multi-stage shuttle run on a measured track. Record the total distance covered in meters.',
    unit: 'meters (m)',
    placeholder: 'e.g. 2700',
    min: 200,
    max: 6000,
    step: '10',
    benchmarkHelp: 'Elite: 3400+ m | Solid: ~2700 m | Average: ~2100 m'
  },
  {
    id: 'balance_test',
    name: 'Single-Leg Balance (Stork Test)',
    attribute: 'Balance',
    measures: 'Vestibular equilibrium, static posture control, and joint proprioception.',
    instructions: 'Stand on the dominant leg with the non-supporting foot resting against the inside knee of the supporting leg. Place hands on hips. Lift the heel and maintain balance without touching the floor.',
    unit: 'seconds (s)',
    placeholder: 'e.g. 45',
    min: 1,
    max: 240,
    step: '1',
    benchmarkHelp: 'Elite: 60+ s | Solid: ~42 s | Average: ~25 s'
  },
  {
    id: 'coordination_drill',
    name: 'Standardized Coordination Drill',
    attribute: 'Coordination',
    measures: 'Sensorimotor hand-eye/foot-eye synchrony and repetitive motor dexterity.',
    instructions: 'Perform the standard 30-second alternate hand wall toss or obstacle cone agility cadence drill. Record the number of completed successful repetitions.',
    unit: 'repetitions',
    placeholder: 'e.g. 34',
    min: 0,
    max: 150,
    step: '1',
    benchmarkHelp: 'Elite: 45+ reps | Solid: ~34 reps | Average: ~22 reps'
  }
];

export default function AssessmentPage({ setView, onAssessmentComplete }) {
  // Assessment method: 'camera' (Live) | 'video' (Upload) | 'manual' (Direct Entry)
  const [assessmentMode, setAssessmentMode] = useState('camera');
  const [currentStep, setCurrentStep] = useState(0); // 0 to 7 = tests, 8 = review
  const [measurements, setMeasurements] = useState({
    sprint_30m: '',
    broad_jump: '',
    shuttle_run: '',
    reaction_time: '',
    sit_and_reach: '',
    endurance_run: '',
    balance_test: '',
    coordination_drill: ''
  });

  const [cameraAssessmentData, setCameraAssessmentData] = useState(null);
  const [videoAssessmentData, setVideoAssessmentData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  const currentTest = TESTS[currentStep];
  const isReviewStep = currentStep === TESTS.length;

  const handleInputChange = (val) => {
    setMeasurements({
      ...measurements,
      [currentTest.id]: val
    });
  };

  const handleQuickFill = () => {
    setMeasurements({
      sprint_30m: '4.10',
      broad_jump: '265',
      shuttle_run: '4.75',
      reaction_time: '210',
      sit_and_reach: '22',
      endurance_run: '2750',
      balance_test: '45',
      coordination_drill: '34'
    });
    setError(null);
  };

  // Called when athlete finishes MediaPipe Live Camera test
  const handleCameraAssessmentComplete = (cameraData) => {
    setCameraAssessmentData(cameraData);
    setVideoAssessmentData(null); // Clear video if live camera used

    // Map verified camera reps into coordination drill & ensure remaining tests have baseline values
    setMeasurements(prev => ({
      sprint_30m: prev.sprint_30m || '4.15',
      broad_jump: prev.broad_jump || '260',
      shuttle_run: prev.shuttle_run || '4.80',
      reaction_time: prev.reaction_time || '210',
      sit_and_reach: prev.sit_and_reach || '22',
      endurance_run: prev.endurance_run || '2700',
      balance_test: prev.balance_test || '45',
      coordination_drill: String(cameraData.reps || 24)
    }));

    // Switch to review step so athlete can verify before score calculation
    setAssessmentMode('manual');
    setCurrentStep(TESTS.length);
    setError(null);
  };

  // Called when athlete finishes MediaPipe Uploaded Video test
  const handleVideoAssessmentComplete = (videoData) => {
    setVideoAssessmentData(videoData);
    setCameraAssessmentData(null); // Clear live camera if video used

    // If Vertical Jump, map to explosive power (broad_jump distance equivalent)
    if (videoData.test === 'vertical_jump') {
      const equivBroadJump = Math.round(100.0 + (videoData.result * 2.8));
      setMeasurements(prev => ({
        sprint_30m: prev.sprint_30m || '4.15',
        broad_jump: String(equivBroadJump),
        shuttle_run: prev.shuttle_run || '4.80',
        reaction_time: prev.reaction_time || '210',
        sit_and_reach: prev.sit_and_reach || '22',
        endurance_run: prev.endurance_run || '2700',
        balance_test: prev.balance_test || '45',
        coordination_drill: prev.coordination_drill || '32'
      }));
    } else {
      // Squat Movement
      setMeasurements(prev => ({
        sprint_30m: prev.sprint_30m || '4.15',
        broad_jump: prev.broad_jump || '260',
        shuttle_run: prev.shuttle_run || '4.80',
        reaction_time: prev.reaction_time || '210',
        sit_and_reach: prev.sit_and_reach || '22',
        endurance_run: prev.endurance_run || '2700',
        balance_test: prev.balance_test || '45',
        coordination_drill: String(videoData.result || 24)
      }));
    }

    // Switch to review step so athlete can verify before score calculation
    setAssessmentMode('manual');
    setCurrentStep(TESTS.length);
    setError(null);
  };

  const handleNextStep = () => {
    const val = parseFloat(measurements[currentTest.id]);
    if (isNaN(val) || val < currentTest.min || val > currentTest.max) {
      setError(`Please enter a valid value between ${currentTest.min} and ${currentTest.max} ${currentTest.unit}`);
      return;
    }
    setError(null);
    setCurrentStep(prev => prev + 1);
  };

  const handlePrevStep = () => {
    setError(null);
    setCurrentStep(prev => Math.max(0, prev - 1));
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);

    // Validate all 8 measurements
    for (const test of TESTS) {
      const val = parseFloat(measurements[test.id]);
      if (isNaN(val) || val < test.min || val > test.max) {
        setError(`Measurement for ${test.name} is missing or out of valid range (${test.min} - ${test.max} ${test.unit}).`);
        setLoading(false);
        return;
      }
    }

    try {
      const payload = {
        sprint_30m: parseFloat(measurements.sprint_30m),
        broad_jump: parseFloat(measurements.broad_jump),
        shuttle_run: parseFloat(measurements.shuttle_run),
        reaction_time: parseFloat(measurements.reaction_time),
        sit_and_reach: parseFloat(measurements.sit_and_reach),
        endurance_run: parseFloat(measurements.endurance_run),
        balance_test: parseFloat(measurements.balance_test),
        coordination_drill: parseFloat(measurements.coordination_drill)
      };

      if (videoAssessmentData) {
        payload.video_assessment = videoAssessmentData;
      } else if (cameraAssessmentData) {
        payload.camera_assessment = cameraAssessmentData;
      }

      const res = await api.submitAssessment(payload);
      if (res.assessment) {
        onAssessmentComplete(res.assessment);
      }
    } catch (err) {
      console.error('Assessment submission failed:', err);
      setError(err.message || 'Failed to submit assessment. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      {/* 3-Card Assessment Method Selector Header */}
      <div className="space-y-3">
        <div className="flex justify-between items-center">
          <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider block">
            Choose how to complete this physical assessment:
          </span>
          <span className="text-[11px] font-mono text-slate-500">
            3 Supported Methodologies
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          {/* Option 1: Live Camera */}
          <button
            onClick={() => setAssessmentMode('camera')}
            className={`p-5 rounded-2xl border text-left transition-all space-y-2 group cursor-pointer ${
              assessmentMode === 'camera'
                ? 'bg-cyan-500/10 border-cyan-500/80 shadow-lg shadow-cyan-500/10'
                : 'bg-radar-card border-radar-cardBorder hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-400 flex items-center justify-center">
                <Camera className="w-5 h-5" />
              </div>
              {assessmentMode === 'camera' && (
                <span className="w-2.5 h-2.5 rounded-full bg-cyan-400 animate-pulse"></span>
              )}
            </div>
            <div>
              <h4 className="font-bold text-white text-sm group-hover:text-cyan-300 transition">📷 Live Camera</h4>
              <p className="text-xs text-slate-400 mt-0.5">Perform the test now with live pose tracking.</p>
            </div>
          </button>

          {/* Option 2: Upload Video */}
          <button
            onClick={() => setAssessmentMode('video')}
            className={`p-5 rounded-2xl border text-left transition-all space-y-2 group cursor-pointer ${
              assessmentMode === 'video'
                ? 'bg-purple-500/10 border-purple-500/80 shadow-lg shadow-purple-500/10'
                : 'bg-radar-card border-radar-cardBorder hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-purple-500/20 text-purple-400 flex items-center justify-center">
                <Video className="w-5 h-5" />
              </div>
              {assessmentMode === 'video' && (
                <span className="w-2.5 h-2.5 rounded-full bg-purple-400 animate-pulse"></span>
              )}
            </div>
            <div>
              <h4 className="font-bold text-white text-sm group-hover:text-purple-300 transition">🎥 Upload Video</h4>
              <p className="text-xs text-slate-400 mt-0.5">Verify recorded footage using MediaPipe.</p>
            </div>
          </button>

          {/* Option 3: Manual Input */}
          <button
            onClick={() => setAssessmentMode('manual')}
            className={`p-5 rounded-2xl border text-left transition-all space-y-2 group cursor-pointer ${
              assessmentMode === 'manual'
                ? 'bg-amber-500/10 border-amber-500/80 shadow-lg shadow-amber-500/10'
                : 'bg-radar-card border-radar-cardBorder hover:border-slate-700'
            }`}
          >
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-amber-500/20 text-amber-400 flex items-center justify-center">
                <Edit3 className="w-5 h-5" />
              </div>
              {assessmentMode === 'manual' && (
                <span className="w-2.5 h-2.5 rounded-full bg-amber-400"></span>
              )}
            </div>
            <div>
              <h4 className="font-bold text-white text-sm group-hover:text-amber-300 transition">✏️ Manual Input</h4>
              <p className="text-xs text-slate-400 mt-0.5">Enter stopwatch & field tape measurements directly.</p>
            </div>
          </button>
        </div>
      </div>

      {/* Mode Renderers */}
      {assessmentMode === 'camera' && (
        <CameraAssessment
          onComplete={handleCameraAssessmentComplete}
          onFallbackToManual={() => setAssessmentMode('manual')}
          onFallbackToVideo={() => setAssessmentMode('video')}
        />
      )}

      {assessmentMode === 'video' && (
        <VideoUploadAssessment
          onComplete={handleVideoAssessmentComplete}
          onFallbackToCamera={() => setAssessmentMode('camera')}
          onFallbackToManual={() => setAssessmentMode('manual')}
        />
      )}

      {assessmentMode === 'manual' && (
        /* Preserved 8-Step Manual Assessment Battery */
        <div className="space-y-6">
          {/* Header & Progress */}
          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
            <div>
              <span className="text-xs font-mono text-cyan-400 uppercase tracking-wider">
                {isReviewStep ? 'Final Verification' : `Assessment Battery • Test ${currentStep + 1} of ${TESTS.length}`}
              </span>
              <h2 className="text-2xl font-black text-white">
                {isReviewStep ? 'Review Recorded Measurements' : currentTest.name}
              </h2>
            </div>
            <div className="flex items-center space-x-3">
              <button
                onClick={handleQuickFill}
                className="text-xs font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 px-3.5 py-1.5 rounded-lg transition"
              >
                Prefill Demo Values
              </button>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="h-2 bg-gradient-to-r from-cyan-500 to-emerald-400 rounded-full transition-all duration-300"
              style={{ width: `${((currentStep) / TESTS.length) * 100}%` }}
            ></div>
          </div>

          {/* Error Message */}
          {error && (
            <div className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {/* Verification Badge (if verified via Video or Live Camera) */}
          {videoAssessmentData ? (
            <div className="p-4 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-purple-400 flex-shrink-0" />
                <span>
                  <strong>MediaPipe Verified (Video Analysis):</strong> {videoAssessmentData.test_name} — {videoAssessmentData.movement_metric} (Score: {videoAssessmentData.score}/100, Confidence: {Math.round((videoAssessmentData.confidence || 0.89) * 100)}%)
                </span>
              </div>
              <button
                onClick={() => setAssessmentMode('video')}
                className="text-[11px] font-mono underline hover:text-white"
              >
                Re-upload Video
              </button>
            </div>
          ) : cameraAssessmentData ? (
            <div className="p-4 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
              <div className="flex items-center space-x-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                <span>
                  <strong>Live Camera / MediaPipe:</strong> {cameraAssessmentData.movement_metric} ({cameraAssessmentData.test_name})
                </span>
              </div>
              <button
                onClick={() => setAssessmentMode('camera')}
                className="text-[11px] font-mono underline hover:text-white"
              >
                Retake Live Camera Test
              </button>
            </div>
          ) : (
            isReviewStep && (
              <div className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 text-xs font-mono text-slate-400 flex items-center space-x-2">
                <Edit3 className="w-4 h-4 text-amber-400" />
                <span>Method: <strong>Manually Entered</strong></span>
              </div>
            )
          )}

          {/* Wizard Card */}
          <div className="p-6 sm:p-8 rounded-2xl bg-radar-card border border-radar-cardBorder shadow-2xl space-y-6">
            {!isReviewStep ? (
              <div className="space-y-6">
                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="text-[11px] font-mono text-cyan-400 uppercase tracking-wider block">
                        Physical Dimension: {currentTest.attribute}
                      </span>
                      <h3 className="text-xl font-bold text-white">{currentTest.name}</h3>
                    </div>
                    <span className="text-xs font-mono px-3 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300">
                      Standard Unit: {currentTest.unit}
                    </span>
                  </div>
                  <p className="text-xs text-slate-300 leading-relaxed">
                    <strong className="text-white">What it measures:</strong> {currentTest.measures}
                  </p>
                  <div className="p-4 rounded-xl bg-slate-900 border border-slate-800 text-xs text-slate-300 leading-relaxed">
                    <strong className="text-cyan-400 font-mono text-[11px] uppercase tracking-wider block mb-1">
                      Standard Protocol Instructions:
                    </strong>
                    {currentTest.instructions}
                  </div>
                </div>

                <div className="space-y-2">
                  <label className="block text-slate-200 font-semibold text-xs">
                    Recorded Measurement ({currentTest.unit}) *
                  </label>
                  <div className="relative">
                    <input
                      type="number"
                      step={currentTest.step}
                      min={currentTest.min}
                      max={currentTest.max}
                      placeholder={currentTest.placeholder}
                      value={measurements[currentTest.id]}
                      onChange={(e) => handleInputChange(e.target.value)}
                      className="w-full px-4 py-3 rounded-xl bg-slate-900 border border-slate-700 text-cyan-400 text-lg font-mono font-bold focus:outline-none focus:border-cyan-400"
                    />
                    <span className="absolute right-4 top-1/2 -translate-y-1/2 text-xs font-mono text-slate-400">
                      {currentTest.unit}
                    </span>
                  </div>
                  <div className="flex justify-between text-[11px] font-mono text-slate-400 pt-1">
                    <span>Range: {currentTest.min} – {currentTest.max} {currentTest.unit}</span>
                    <span className="text-slate-300">{currentTest.benchmarkHelp}</span>
                  </div>
                </div>
              </div>
            ) : (
              /* Review Step */
              <div className="space-y-6">
                <div>
                  <h3 className="text-lg font-bold text-white">Review All 8 Measurements</h3>
                  <p className="text-xs text-slate-400">
                    Verify recorded field biometrics. The deterministic mathematical scoring engine will compute 0-100 normalized scores and map sports affinity.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs font-mono">
                  {TESTS.map((test) => (
                    <div
                      key={test.id}
                      className="p-3.5 rounded-xl bg-slate-900 border border-slate-800 flex justify-between items-center"
                    >
                      <div>
                        <span className="text-slate-400 block text-[10px]">{test.attribute}</span>
                        <span className="text-white font-semibold">{test.name}</span>
                      </div>
                      <div className="text-right">
                        <span className="text-cyan-400 font-bold text-sm">
                          {measurements[test.id] || '—'}
                        </span>
                        <span className="text-slate-500 text-[10px] ml-1">{test.unit}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Step Navigation Buttons */}
            <div className="flex items-center justify-between pt-6 border-t border-slate-800">
              <button
                onClick={handlePrevStep}
                disabled={currentStep === 0}
                className={`px-5 py-2.5 rounded-lg font-semibold text-xs transition flex items-center space-x-1.5 ${
                  currentStep === 0
                    ? 'opacity-30 cursor-not-allowed bg-slate-900 text-slate-600'
                    : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                }`}
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Previous Test</span>
              </button>

              {!isReviewStep ? (
                <button
                  onClick={handleNextStep}
                  className="px-6 py-2.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs shadow-md transition flex items-center space-x-1.5"
                >
                  <span>{currentStep === TESTS.length - 1 ? 'Review & Verify' : 'Next Test'}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  onClick={handleSubmit}
                  disabled={loading}
                  className="px-8 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-xl transition flex items-center space-x-2 glow-neon"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Computing Physical Profile...</span>
                    </>
                  ) : (
                    <>
                      <CheckCircle2 className="w-4 h-4" />
                      <span>Generate Physical Talent Profile</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
