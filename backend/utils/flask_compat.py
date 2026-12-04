"""
Flask & CORS Compatibility Layer
Seamlessly uses real Flask + flask_cors in production (Render, standard environments)
and provides a zero-dependency pure-Python WSGI implementation for environments
without pre-installed third-party packages.
"""

import sys

try:
    from flask import Flask, Blueprint, request, jsonify, g, make_response, Response
    from flask_cors import CORS
    USING_COMPAT = False
except ImportError:
    USING_COMPAT = True
    import json
    import re
    import urllib.parse
    import threading
    from wsgiref.simple_server import make_server

    _local = threading.local()

    class RequestProxy:
        def __getattr__(self, name):
            req = getattr(_local, 'request', None)
            if req is None:
                raise RuntimeError("Working outside of request context")
            return getattr(req, name)

    class GProxy:
        def __getattr__(self, name):
            g_ctx = getattr(_local, 'g', None)
            if g_ctx is None:
                raise RuntimeError("Working outside of request context")
            return g_ctx.get(name, None)

        def __setattr__(self, name, value):
            g_ctx = getattr(_local, 'g', None)
            if g_ctx is None:
                g_ctx = {}
                _local.g = g_ctx
            g_ctx[name] = value

    request = RequestProxy()
    g = GProxy()

    class Response:
        def __init__(self, response=None, status=200, headers=None, mimetype='text/html'):
            self.status = status
            self.mimetype = mimetype
            self.headers = list(headers or [])
            self.response = response or []
            if isinstance(self.response, (str, bytes)):
                self.response = [self.response]

        def get_status_string(self):
            status_map = {
                200: "200 OK",
                201: "201 Created",
                204: "204 No Content",
                400: "400 Bad Request",
                401: "401 Unauthorized",
                403: "403 Forbidden",
                404: "404 Not Found",
                405: "405 Method Not Allowed",
                409: "409 Conflict",
                422: "422 Unprocessable Entity",
                500: "500 Internal Server Error"
            }
            return status_map.get(self.status, f"{self.status} Unknown")

    def jsonify(*args, **kwargs):
        if args and kwargs:
            raise TypeError("jsonify() behavior with both positional and keyword arguments is undefined")
        data = args[0] if args else kwargs
        body = json.dumps(data, default=str)
        headers = [('Content-Type', 'application/json')]
        return Response([body.encode('utf-8')], status=200, headers=headers, mimetype='application/json')

    def make_response(rv, status=None):
        if isinstance(rv, Response):
            if status is not None:
                rv.status = status
            return rv
        if isinstance(rv, tuple):
            body, code = rv[0], rv[1]
            extra_headers = rv[2] if len(rv) > 2 else []
            resp = make_response(body, code)
            if isinstance(extra_headers, dict):
                resp.headers.extend(extra_headers.items())
            elif isinstance(extra_headers, list):
                resp.headers.extend(extra_headers)
            return resp
        if isinstance(rv, (dict, list)):
            resp = jsonify(rv)
            if status is not None:
                resp.status = status
            return resp
        if isinstance(rv, str):
            return Response([rv.encode('utf-8')], status=status or 200, mimetype='text/html')
        if isinstance(rv, bytes):
            return Response([rv], status=status or 200, mimetype='application/octet-stream')
        return Response([str(rv).encode('utf-8')], status=status or 200)

    class InternalRequest:
        def __init__(self, environ):
            self.environ = environ
            self.method = environ.get('REQUEST_METHOD', 'GET').upper()
            raw_path = environ.get('PATH_INFO', '/')
            self.query_string = environ.get('QUERY_STRING', '')
            if '?' in raw_path:
                self.path, q = raw_path.split('?', 1)
                if not self.query_string:
                    self.query_string = q
            else:
                self.path = raw_path

            self.args = dict(urllib.parse.parse_qsl(self.query_string))
            self.headers = {}
            for k, v in environ.items():
                if k.startswith('HTTP_'):
                    header_name = k[5:].replace('_', '-').title()
                    self.headers[header_name] = v
                elif k in ('CONTENT_TYPE', 'CONTENT_LENGTH'):
                    header_name = k.replace('_', '-').title()
                    self.headers[header_name] = v

            self._json = None
            self._json_parsed = False
            self.body_bytes = b''
            content_length = int(environ.get('CONTENT_LENGTH') or 0)
            if content_length > 0:
                self.body_bytes = environ['wsgi.input'].read(content_length)

        @property
        def json(self):
            return self.get_json()

        def get_json(self, force=False, silent=False):
            if not self._json_parsed:
                self._json_parsed = True
                if not self.body_bytes:
                    self._json = None
                else:
                    try:
                        self._json = json.loads(self.body_bytes.decode('utf-8'))
                    except Exception as e:
                        if not silent:
                            raise e
                        self._json = None
            return self._json

    class Blueprint:
        def __init__(self, name, import_name, url_prefix=''):
            self.name = name
            self.import_name = import_name
            self.url_prefix = url_prefix.rstrip('/')
            self.routes = []

        def route(self, rule, methods=None):
            def decorator(f):
                self.routes.append((rule, methods or ['GET'], f))
                return f
            return decorator

    class Flask:
        def __init__(self, import_name):
            self.import_name = import_name
            self.routes = []
            self.before_request_funcs = []
            self.after_request_funcs = []
            self.error_handlers = {}
            self.cors_enabled = False
            self.cors_origins = ["*"]

        def before_request(self, f):
            self.before_request_funcs.append(f)
            return f

        def after_request(self, f):
            self.after_request_funcs.append(f)
            return f

        def errorhandler(self, code_or_exception):
            def decorator(f):
                self.error_handlers[code_or_exception] = f
                return f
            return decorator

        def route(self, rule, methods=None):
            def decorator(f):
                self.register_route(rule, methods or ['GET'], f)
                return f
            return decorator

        def register_route(self, rule, methods, f):
            # Convert flask pattern to regex
            # e.g., /api/assessments/<id> -> ^/api/assessments/(?P<id>[^/]+)$
            pattern = re.sub(r'<([^>]+)>', r'(?P<\1>[^/]+)', rule)
            regex = re.compile(f"^{pattern}$")
            self.routes.append((rule, regex, [m.upper() for m in methods], f))

        def register_blueprint(self, blueprint, url_prefix=None):
            prefix = (url_prefix if url_prefix is not None else blueprint.url_prefix).rstrip('/')
            for rule, methods, handler in blueprint.routes:
                full_rule = prefix + ('/' + rule.lstrip('/') if rule else '')
                if not full_rule:
                    full_rule = '/'
                self.register_route(full_rule, methods, handler)

        def wsgi_app(self, environ, start_response):
            req = InternalRequest(environ)
            _local.request = req
            _local.g = {}

            # Handle CORS OPTIONS Preflight
            if req.method == 'OPTIONS':
                origin = req.headers.get('Origin', '*')
                headers = [
                    ('Access-Control-Allow-Origin', origin),
                    ('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, PATCH, OPTIONS'),
                    ('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With'),
                    ('Access-Control-Allow-Credentials', 'true'),
                    ('Content-Type', 'text/plain')
                ]
                start_response("200 OK", headers)
                return [b"OK"]

            response = None
            try:
                for before in self.before_request_funcs:
                    rv = before()
                    if rv is not None:
                        response = make_response(rv)
                        break

                if response is None:
                    path_matched = False
                    method_matched = False
                    for rule, regex, methods, handler in self.routes:
                        m = regex.match(req.path)
                        if m:
                            path_matched = True
                            if req.method in methods or 'ANY' in methods:
                                method_matched = True
                                kwargs = m.groupdict()
                                rv = handler(**kwargs) if kwargs else handler()
                                response = make_response(rv)
                                break
                    if not method_matched and path_matched:
                        response = make_response({"error": "Method Not Allowed"}, 405)
                    elif not path_matched:
                        response = make_response({"error": f"Route not found: {req.path}"}, 404)

            except Exception as e:
                import traceback
                traceback.print_exc()
                if 500 in self.error_handlers:
                    response = make_response(self.error_handlers[500](e), 500)
                else:
                    response = make_response({"error": "Internal Server Error", "details": str(e)}, 500)

            # Apply after_request handlers
            for after in self.after_request_funcs:
                response = after(response)

            # Apply CORS headers
            if self.cors_enabled:
                origin = req.headers.get('Origin', '*')
                response.headers.append(('Access-Control-Allow-Origin', origin))
                response.headers.append(('Access-Control-Allow-Methods', 'GET, POST, PUT, DELETE, OPTIONS'))
                response.headers.append(('Access-Control-Allow-Headers', 'Content-Type, Authorization'))
                response.headers.append(('Access-Control-Allow-Credentials', 'true'))

            # Ensure Content-Type
            has_ct = any(k.lower() == 'content-type' for k, _ in response.headers)
            if not has_ct:
                response.headers.append(('Content-Type', response.mimetype))

            # Send WSGI response
            start_response(response.get_status_string(), response.headers)
            body = response.response
            if isinstance(body, list):
                return [item if isinstance(item, bytes) else str(item).encode('utf-8') for item in body]
            if isinstance(body, str):
                return [body.encode('utf-8')]
            if isinstance(body, bytes):
                return [body]
            return [b""]

        def __call__(self, environ, start_response):
            return self.wsgi_app(environ, start_response)

        def run(self, host='0.0.0.0', port=5000, debug=False):
            print(f" * Apex Radar Server running on http://{host}:{port} (Compat: {USING_COMPAT})", flush=True)
            server = make_server(host, port, self)
            try:
                server.serve_forever()
            except KeyboardInterrupt:
                print("\nServer stopped.")

    def CORS(app, origins=None, **kwargs):
        app.cors_enabled = True
        if origins:
            app.cors_origins = origins if isinstance(origins, list) else [origins]
