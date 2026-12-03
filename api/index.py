import os
import sys
import threading

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from server import AppHandler, init_db

_database_initialized = False
_database_init_lock = threading.Lock()


class handler(AppHandler):
    def _initialize_database(self):
        global _database_initialized
        if _database_initialized:
            return True
        with _database_init_lock:
            if _database_initialized:
                return True
            try:
                # Vercel does not run server.py's local __main__ startup block.
                # Create the schema on the first API request without adding the
                # local demo administrator to the production database.
                init_db(seed_admin=False)
                _database_initialized = True
                return True
            except Exception as exc:
                print(f"Database initialization failed: {type(exc).__name__}")
                self.send_json(503, {"error": "Veritabanına bağlanılamadı. Vercel ortamındaki DATABASE_URL ayarını ve veritabanı durumunu kontrol edin."})
                return False

    def do_GET(self):
        if self._initialize_database():
            super().do_GET()

    def do_POST(self):
        if self._initialize_database():
            super().do_POST()

    def do_PUT(self):
        if self._initialize_database():
            super().do_PUT()

    def do_DELETE(self):
        if self._initialize_database():
            super().do_DELETE()
