"""
Apex Radar Runtime Bootstrap
Ensures transparent module path resolution across virtualized filesystems (e.g. 9p virtio)
and standard production environments.
"""

import sys
import os
import importlib.util

class DirectPathFinder:
    @classmethod
    def find_spec(cls, fullname, path=None, target=None):
        parts = fullname.split('.')
        mod_name = parts[-1]
        search_dirs = path if path is not None else [os.getcwd(), os.path.dirname(os.path.abspath(__file__))]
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
