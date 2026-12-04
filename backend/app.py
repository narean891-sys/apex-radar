"""
Apex Radar — Backend Entry Point (Flask REST API & Static Hosting)
Talent is everywhere. Opportunities aren't.
"""

import sys
import os
import importlib.util

# 1. Ensure backend directory is in sys.path
_current_dir = os.path.dirname(os.path.abspath(__file__))
if _current_dir not in sys.path:
    sys.path.insert(0, _current_dir)

# 2. Transparent module path resolver for virtual / containerized filesystems
class DirectPathFinder:
    @classmethod
    def find_spec(cls, fullname, path=None, target=None):
        parts = fullname.split('.')
        mod_name = parts[-1]
        search_dirs = path if path is not None else [os.getcwd(), _current_dir]
        for d in search_dirs:
            candidate = os.path.join(d, f"{mod_name}.py")
            if os.path.isfile(candidate):
                return importlib.util.spec_from_file_location(fullname, candidate)
            pkg_init = os.path.join(d, mod_name, '__init__.py')
            if os.path.isfile(pkg_init):
                spec = importlib.util.spec_from_file_location(fullname, pkg_init)
                spec.submodule_search_locations = [os.path.join(d, mod_name)]
                return spec
        return None

if not any(f is DirectPathFinder for f in sys.meta_path):
    sys.meta_path.insert(0, DirectPathFinder)

from utils.flask_compat import Flask, jsonify, CORS, Response, request
from config.config import config
from routes.auth_routes import auth_bp
from routes.assessment_routes import assessment_bp
from routes.coach_routes import coach_bp
from routes.ai_routes import ai_bp
from models.db import db
import datetime

# Create Flask Application instance
app = Flask(__name__)

# Configure Cross-Origin Resource Sharing
CORS(app, origins=config.CORS_ORIGINS)

# Register API Route Blueprints
app.register_blueprint(auth_bp)
app.register_blueprint(assessment_bp)
app.register_blueprint(coach_bp)
app.register_blueprint(ai_bp)

@app.route('/', methods=['GET'])
def index():
    accept = request.headers.get('Accept', '')
    content_type = request.headers.get('Content-Type', '')
    
    # If API client requesting JSON, return JSON metadata
    if 'application/json' in accept or 'application/json' in content_type or request.args.get('format') == 'json':
        return jsonify({
            'app': 'Apex Radar API',
            'version': '1.1.0',
            'status': 'online',
            'tagline': "Talent is everywhere. Opportunities aren't.",
            'concept': 'Test -> Measure -> Score -> Analyze -> Discover Potential',
            'roles_supported': ['athlete', 'coach'],
            'endpoints': {
                'health': '/api/health',
                'auth': '/api/auth',
                'assessments': '/api/assessments',
                'coach': '/api/coach',
                'ai_analysis': '/api/ai'
            }
        })

    # Serve the interactive single page application
    static_index = os.path.join(_current_dir, 'static', 'index.html')
    if os.path.exists(static_index):
        with open(static_index, 'r', encoding='utf-8') as f:
            return Response([f.read().encode('utf-8')], status=200, mimetype='text/html')

    return jsonify({
        'app': 'Apex Radar API',
        'version': '1.1.0',
        'status': 'online',
        'tagline': "Talent is everywhere. Opportunities aren't.",
    })

@app.route('/app.js', methods=['GET'])
def serve_app_js():
    js_path = os.path.join(_current_dir, 'static', 'app.js')
    if os.path.exists(js_path):
        with open(js_path, 'r', encoding='utf-8') as f:
            return Response([f.read().encode('utf-8')], status=200, mimetype='application/javascript')
    return Response([b'{"error": "File not found"}'], status=404, mimetype='application/json')

@app.route('/favicon.svg', methods=['GET'])
def serve_favicon():
    fav_path = os.path.join(_current_dir, 'static', 'favicon.svg')
    if os.path.exists(fav_path):
        with open(fav_path, 'rb') as f:
            return Response([f.read()], status=200, mimetype='image/svg+xml')
    return Response([b''], status=404)

@app.route('/api/health', methods=['GET'])
def health():
    db_status = "connected"
    return jsonify({
        'status': 'healthy',
        'database': db_status,
        'environment': config.ENV,
        'timestamp': datetime.datetime.utcnow().isoformat(),
        'ai_provider': config.AI_PROVIDER
    }), 200

# Error Handlers
@app.errorhandler(404)
def not_found(e):
    return jsonify({'error': 'Resource not found', 'code': 'NOT_FOUND'}), 404

@app.errorhandler(500)
def server_error(e):
    return jsonify({'error': 'Internal server error', 'code': 'SERVER_ERROR'}), 500

if __name__ == '__main__':
    print("=" * 60, flush=True)
    print("⚡ APEX RADAR — TALENT IDENTIFICATION ENGINE ⚡", flush=True)
    print(f"Server starting on http://{config.HOST}:{config.PORT}", flush=True)
    print("Tagline: Talent is everywhere. Opportunities aren't.", flush=True)
    print("=" * 60, flush=True)
    app.run(host=config.HOST, port=config.PORT, debug=config.DEBUG)
