"""
Apex Radar Local Development Runner
"""

import sys
import os
import importlib.util

# Ensure bootstrap is loaded
_backend_dir = os.path.dirname(os.path.abspath(__file__))
if _backend_dir not in sys.path:
    sys.path.insert(0, _backend_dir)
_boot_path = os.path.join(_backend_dir, 'bootstrap.py')
if os.path.exists(_boot_path):
    _spec = importlib.util.spec_from_file_location('bootstrap', _boot_path)
    _mod = importlib.util.module_from_spec(_spec)
    sys.modules['bootstrap'] = _mod
    _spec.loader.exec_module(_mod)

from app import app
from config.config import config

if __name__ == '__main__':
    print("=" * 60)
    print("⚡ APEX RADAR API SERVER ⚡")
    print(f"Running at: http://{config.HOST}:{config.PORT}")
    print("Tagline: Talent is everywhere. Opportunities aren't.")
    print("=" * 60)
    app.run(host=config.HOST, port=config.PORT, debug=config.DEBUG)
