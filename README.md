# Apex Radar 🎯⚡

> **"Talent is everywhere. Opportunities aren't."**

Apex Radar is an AI-assisted physical talent identification and scouting platform focused strictly on individual sports, measurable physical abilities, and automated computer-vision movement assessment. 

The platform does **not** attempt to measure mental strength, psychology, motivation, game intelligence, or personality. Instead, it follows a rigorous, objective principle:

```
Test  ➔  Measure  ➔  Score  ➔  Analyze  ➔  Discover Potential
```

Athletes complete physical assessments across 8 measurable dimensions using **3 distinct assessment methods**:
1. **📷 Live Camera**: Real-time MediaPipe Pose webcam tracking with live skeleton overlay and automated rep/depth counting.
2. **🎥 Upload Video**: Client-side MediaPipe Pose frame-by-frame video analysis (Vertical Jump flight time kinematics $h = \frac{1}{8} g t^2$ and Squat movement).
3. **✏️ Manual Input**: Standardized field input wizard for recorded stopwatch and tape measurements.

Their raw biometrics are converted into calibrated physical-performance scores, analyzed to produce a physical athlete profile, and mapped to suitable individual sports and Olympic/collegiate events.

Coaches and scouts use the platform to search, filter, and discover verified athletic talent across the nation using exact biomechanical criteria, manage scouting shortlists, and initiate direct recruitment inquiries.

---

## 🏃 3 Assessment Methodologies

### 1. 📷 Live Camera Assessment
- Real-time MediaPipe Pose joint tracking using athlete's device webcam.
- Automated rep counting, knee flexion angle measurement, and depth feedback.
- Interactive canvas skeleton overlay.
- Automatic fallback to Video Upload or Manual Entry if camera access is denied.

### 2. 🎥 Upload Video Assessment
- Supports MP4, WebM, and MOV video recordings.
- Client-side browser processing using MediaPipe Pose (frame-by-frame analysis at ~20 fps).
- **Vertical Jump Assessment**: Tracks hip and ankle vertical displacement, measures flight time, and computes jump height via physics kinematics ($h = \frac{1}{8} g t^2$) calibrated against body height.
- **Squat Movement Assessment**: Tracks knee flexion angles across frames to verify full depth ($\le 105^\circ$) and counts repetitions.
- Verification States: `PENDING` $\to$ `ANALYZING` $\to$ `VERIFIED` $\to$ `FAILED`.
- Verified results are deterministically scored and directly integrated into the 8-dimension assessment battery.
- Automatic fallback if video verification cannot be confirmed (e.g. poor lighting, person out of frame).

### 3. ✏️ Manual Input Entry
- Direct entry wizard for standard field tests (30m Sprint, Broad Jump, Shuttle Run, Reaction Time, Sit-and-Reach, Endurance Run, Single-Leg Balance, Coordination Drill).
- Validated against strict athletic plausibility bounds.

---

## 🏷️ Verification Labeling

Every assessment result is clearly labeled to ensure transparency:
- **`MediaPipe Verified`**: Results analyzed and verified from recorded video footage via MediaPipe.
- **`Live Camera / MediaPipe`**: Results tracked live through the athlete's camera using MediaPipe Pose.
- **`Manually Entered`**: Measurements entered directly from manual timing or tape measurement.

---

## 🔒 Privacy Guarantees

- Video files and live camera frames are **processed locally in the athlete's browser**.
- Video footage is **never uploaded, permanently stored, or sent to third-party AI services**.
- Only the resulting verified measurement (e.g., `result: 42.0 cm`, `confidence: 0.89`), method, and timestamp are saved to the athlete's profile.

---

## 👥 Two Distinct Account Roles

Apex Radar features strict role-based access control (RBAC):

### 1. 🏃 Athlete Account
- **Registration**: Name, Email, Password, Age, Gender, Height (cm), Optional Sporting Background.
- **Features**:
  - **Athlete Dashboard**: Personal performance rating, latest assessment summary, history table with verification badges.
  - **3-Way Assessment**: Live Camera, Upload Video, or Manual Input.
  - **Talent Radar**: Interactive SVG spider/radar chart visualizing the athlete's 8 physical dimensions.
  - **8 Normalized Scores**: 0–100 benchmark-calibrated scores for Speed, Power, Agility, Reaction Time, Flexibility, Endurance, Balance, and Coordination.
  - **Sport/Event Recommendations**: Mathematical affinity matching across 9 individual sports.
  - **AI Coaching Insights**: Narrative analysis highlighting standout kinetic strengths and developmental growth areas with ethical disclaimers.

### 2. 📋 Coach / Scout Account
- **Registration**: Name, Email, Password, Primary Sport/Event Focus, Organization/College/Academy, Role Title (Head Coach, Assistant Coach, Talent Scout, Recruiter).
- **Features**:
  - **Athlete Discovery & Search**: Nationwide database of verified athletes.
  - **Biomechanical Ability Filters**: Filter candidates by minimum scores in Speed, Explosive Power, Agility, Endurance, and Overall rating.
  - **Sport Affinity Filter**: Find candidates matching specific individual disciplines (e.g. Sprinting, Long Jump, Badminton, Swimming).
  - **Multi-Variable Sorting**: Rank athletes by speed, power, overall performance, or recency.
  - **Dossier & Radar View**: Inspect full athlete biometric profiles, radar charts, and verification badges (`MediaPipe Verified`, `Live Camera / MediaPipe`, `Manually Entered`).
  - **Saved Shortlist**: Pin and track promising candidates for trials and recruitment.
  - **Scouting Outreach**: Dispatch formal trial invitations, scholarship evaluations, and scouting inquiries directly to athletes.

---

## 🏗️ Technology Stack

| Layer | Technologies |
|---|---|
| **Computer Vision** | Google MediaPipe Pose (Web Assembly / JS API), HTML5 Canvas 2D |
| **Frontend** | React 18, Vite, Tailwind CSS, Responsive Component Architecture |
| **Backend** | Python 3.11, Flask RESTful API, WSGI Architecture |
| **Database** | MongoDB (configured for MongoDB Atlas cloud deployment with local persistent fallback) |
| **Security & RBAC** | PBKDF2-HMAC-SHA256 password hashing with unique salts, JWT token authorization, role barriers |
| **AI Analysis** | Gemini API / OpenAI API integration + Deterministic Fallback Sports Science Engine |
| **Version Control** | Git & GitHub |
| **Deployment Targets** | Frontend on **Vercel**, Backend on **Render**, Database on **MongoDB Atlas** |

---

## 📁 Project Structure

```
apex-radar/
├── frontend/
│   ├── public/
│   │   └── favicon.svg
│   ├── src/
│   │   ├── assets/            # Graphics, icons, logos
│   │   ├── components/        # Reusable UI components:
│   │   │   ├── Navbar.jsx
│   │   │   ├── Footer.jsx
│   │   │   ├── RadarChart.jsx
│   │   │   ├── ScoreCard.jsx
│   │   │   ├── SportRecommendationCard.jsx
│   │   │   ├── CameraAssessment.jsx       # MediaPipe Live Camera Component
│   │   │   └── VideoUploadAssessment.jsx  # MediaPipe Video Upload Component
│   │   ├── pages/             # Route pages:
│   │   │   ├── LandingPage.jsx
│   │   │   ├── AbilitiesPage.jsx
│   │   │   ├── LoginPage.jsx
│   │   │   ├── RegisterPage.jsx
│   │   │   ├── DashboardPage.jsx          # Athlete Dashboard
│   │   │   ├── CoachDashboardPage.jsx     # Coach/Scout Discovery Dashboard
│   │   │   ├── AssessmentPage.jsx         # 3-Way Assessment Flow
│   │   │   └── ProfilePage.jsx            # Biomechanical Profile & Radar
│   │   ├── services/          # API client and authentication token manager
│   │   ├── App.jsx            # Role-aware router and session state
│   │   ├── main.jsx           # Vite application entrypoint
│   │   └── index.css          # Tailwind CSS definitions
│   ├── dist/                  # Static SPA distribution bundle
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   ├── postcss.config.js
│   ├── vercel.json
│   └── .env.example
│
├── backend/
│   ├── app.py                 # Flask application entry point with static UI hosting
│   ├── run.py                 # Local server runner
│   ├── bootstrap.py           # Transparent module path loader
│   ├── config/
│   │   └── config.py          # Environment configuration loader
│   ├── models/
│   │   ├── db.py              # MongoDB Atlas connection & local persistent collection adapter
│   │   ├── user.py            # User, Athlete, Coach, and Scouting Connection models
│   │   └── assessment.py      # Assessment & MediaPipe verification models
│   ├── routes/
│   │   ├── auth_routes.py     # Dual-role Register, Login, and Me
│   │   ├── assessment_routes.py # Athlete assessment, camera-verify, and video-verify
│   │   ├── coach_routes.py    # Discovery, filtering, shortlisting, and connections
│   │   └── ai_routes.py       # AI athlete insights & event recommendations
│   ├── services/
│   │   ├── scoring_service.py # Transparent scoring algorithms (0-100 normalized scores)
│   │   ├── recommendation_service.py # Weighted sport/event matching engine
│   │   └── ai_service.py      # AI athlete profile analysis & summary generation
│   ├── utils/
│   │   ├── auth_utils.py      # Password hashing, JWT token manager, @role_required decorator
│   │   ├── validation.py      # Role-specific input validators
│   │   └── flask_compat.py    # Zero-dependency WSGI/Flask server adapter
│   ├── static/                # Packaged web application bundle with MediaPipe scripts
│   ├── tests/
│   │   ├── test_phase1.py            # Foundational unit tests
│   │   ├── test_api_endpoints.py     # REST endpoint integration tests
│   │   ├── test_full_flow.py         # End-to-end athlete flow tests
│   │   ├── test_coach_scout.py       # Multi-role RBAC and coach discovery tests
│   │   ├── test_camera_assessment.py # Live camera movement tests
│   │   └── test_video_assessment.py  # Video upload verification tests
│   ├── requirements.txt       # Production dependencies for Render
│   ├── render.yaml            # Render deployment blueprint
│   └── .env.example
│
├── README.md
└── .gitignore
```

---

## 🏃 Measurable Physical Abilities & Assessments

1. **Speed** — *30m Sprint* (seconds)
2. **Explosive Power** — *Vertical Jump / Standing Broad Jump* (centimeters)
3. **Agility** — *Shuttle Run / T-Test* (seconds)
4. **Reaction Time** — *Reaction Time Test* (milliseconds)
5. **Flexibility** — *Sit-and-Reach Test* (centimeters)
6. **Endurance** — *Timed Standard Run* (meters)
7. **Balance** — *Single-Leg Balance Test* (seconds)
8. **Coordination & Power** — *Squat Movement & Repetition Drill* (repetitions)

---

## 🚀 Running the Application Locally

### 1. Integrated Server (Fastest — Runs Frontend & Backend)

```bash
cd apex-radar/backend
python run.py
```
Open **`http://localhost:5000`** in your browser.

### 2. Testing the 3 Assessment Flows Locally

#### A. Live Camera Flow
1. Register or sign in as an **Athlete**.
2. Click **Start Assessment** $\to$ select **📷 Live Camera**.
3. Allow camera access, step back until your body is visible, and click **Start Test**.
4. Perform squats; reps increment when knee flexion reaches $< 105^\circ$ and rises back upright.
5. Click **Stop Test** $\to$ **Apply Result & Continue Assessment**.

#### B. Upload Video Flow
1. On the assessment screen, select **🎥 Upload Video**.
2. Select an MP4, WebM, or MOV video clip of an athlete performing a jump or squat.
3. Review the video preview, duration, and file size.
4. Click **⚡ Analyze Video with MediaPipe**.
5. Watch MediaPipe track body landmarks frame-by-frame and calculate the verified measurement (e.g., Jump Height: 42 cm, Confidence: 89%, Physical Ability Score: 78/100).
6. Click **Use Result in Physical Assessment**.
7. The verified measurement is transferred into the assessment battery and submitted to the scoring system.
8. On the Athlete Profile, note the **MediaPipe Verified** banner!

#### C. Manual Input Flow
1. Select **✏️ Manual Input**.
2. Step through the 8-test guided wizard or click **Prefill Demo Values**.
3. Submit to calculate 0–100 scores.
4. On the profile, the entry method is labeled **Manually Entered**.

### 3. Automated Test Suite

```bash
cd apex-radar/backend
python tests/test_video_assessment.py
python tests/test_camera_assessment.py
python tests/test_coach_scout.py
python tests/test_full_flow.py
```

---

## 🌐 Production Deployment

- **Frontend on Vercel**: Import repository, set root directory to `frontend`, add `VITE_API_URL` pointing to your deployed backend.
- **Backend on Render**: Create Web Service from repository, set root directory to `backend`, start command `gunicorn app:app`, and configure `MONGODB_URI`.
- **Database on MongoDB Atlas**: Standard MongoDB Atlas cluster with TLS connection string.

---

## ⚖️ Scientific & Ethical Disclaimer

All scores generated by Apex Radar are **platform-generated performance indicators** intended for talent discovery and physical benchmarking. They do not constitute medical, biomechanical, or definitive clinical assessments, nor do they guarantee future competitive outcomes.
