import os
import sys
import threading
import traceback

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
        self._handle_api_request("do_GET")

    def do_POST(self):
        self._handle_api_request("do_POST")

    def do_PUT(self):
        self._handle_api_request("do_PUT")

    def do_DELETE(self):
        self._handle_api_request("do_DELETE")

    def _handle_api_request(self, method_name):
        try:
            if self._initialize_database():
                getattr(super(), method_name)()
        except Exception as error:
            diagnostic = getattr(error, "diag", None)
            print(
                f"Unhandled {method_name} API failure for {self.path}: "
                f"type={type(error).__name__} "
                f"sqlstate={getattr(error, 'sqlstate', None)} "
                f"constraint={getattr(diagnostic, 'constraint_name', None)}"
            )
            if isinstance(error, NameError):
                print(
                    f"Unhandled API missing name: {getattr(error, 'name', None)}; "
                    f"detail={error}"
                )
                traceback.print_exc()
            try:
                request_path = self.path.split("?", 1)[0]
                if method_name == "do_POST" and request_path == "/api/forum/replies":
                    message = "Forum yanıtı sunucuda işlenemedi. Lütfen tekrar deneyin."
                else:
                    message = "Sunucu isteği tamamlayamadı. Lütfen yeniden deneyin."
                self.send_json(500, {"error": message})
            except Exception:
                pass
