import psycopg
from psycopg.rows import dict_row
import os
import hashlib
import secrets
import json
import time
import re
from datetime import datetime, date
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen
import mimetypes

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
PUBLIC_DIR = os.path.join(BASE_DIR, "public")
if os.environ.get("VERCEL") == "1":
    # Vercel's deployed application directory is read-only; only /tmp is writable.
    RUNTIME_DIR = os.path.join("/tmp", "ogretmenajandasi")
else:
    RUNTIME_DIR = BASE_DIR
UPLOAD_DIR = os.path.join(RUNTIME_DIR, "uploads")
BACKUP_DIR = os.path.join(RUNTIME_DIR, "backups")
DEFAULT_USEFUL_LINKS = [
    ("GençTek Video 1", "https://www.youtube.com/watch?v=yMriF5DNfcs"),
    ("GençTek Video 2", "https://www.youtube.com/watch?v=jDFVp-GaUKo"),
    ("GençTek Video 3", "https://www.youtube.com/watch?v=UHVR12O-2J0"),
    ("GençTek Video 4", "https://www.youtube.com/watch?v=rWnDCZ-NIEE"),
]

os.makedirs(UPLOAD_DIR, exist_ok=True)
os.makedirs(BACKUP_DIR, exist_ok=True)


def load_env():
    env_path = os.path.join(BASE_DIR, ".env")
    if os.path.isfile(env_path):
        with open(env_path, "r", encoding="utf-8") as f:
            for line in f:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                k, v = line.split("=", 1)
                v = v.strip().strip('"').strip("'")
                os.environ.setdefault(k.strip(), v)


load_env()
DATABASE_URL = os.environ.get("DATABASE_URL", "")
if DATABASE_URL.startswith("prisma+postgres://"):
    DATABASE_URL = DATABASE_URL.replace("prisma+postgres://", "postgres://", 1)

# In-memory CAPTCHA store; request throttling and login lockouts are persisted in Postgres.
CAPTCHAS = {}          # captcha_id -> {answer, expires_at}

SESSION_TIMEOUT_SEC = 1800  # 30 minutes auto-logout
MONTHLY_TOKEN_GRANT = 1000
AI_ANALYSIS_COST = 450
EVENT_REWARD_POINTS = 5


def hash_password(password: str, salt: str = None) -> str:
    if salt is None:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verify_password(password: str, stored: str) -> bool:
    try:
        salt, hex_hash = stored.split("$", 1)
        return hash_password(password, salt) == stored
    except Exception:
        return False


class PGConn:
    def __init__(self, conn):
        self._conn = conn

    def execute(self, sql, params=None):
        pg_sql = sql.replace("?", "%s")
        return self._conn.execute(pg_sql, params or ())

    def commit(self):
        self._conn.commit()

    def close(self):
        self._conn.close()


def get_db():
    conn = psycopg.connect(DATABASE_URL, row_factory=dict_row)
    return PGConn(conn)


def init_db(seed_admin=True):
    conn = get_db()
    ddl_statements = [
        """CREATE TABLE IF NOT EXISTS users (
            id SERIAL PRIMARY KEY,
            name TEXT NOT NULL,
            email TEXT UNIQUE NOT NULL,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'teacher',
            status TEXT NOT NULL DEFAULT 'pending',
            email_verified INTEGER NOT NULL DEFAULT 0,
            verification_code TEXT,
            certificate_path TEXT,
            tokens_remaining INTEGER NOT NULL DEFAULT 1000,
            tokens_monthly_limit INTEGER NOT NULL DEFAULT 1000,
            token_reset_month TEXT NOT NULL,
            ai_used_today INTEGER NOT NULL DEFAULT 0,
            ai_daily_limit INTEGER NOT NULL DEFAULT 1,
            ai_reset_date TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS classes (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            grade TEXT,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS students (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            student_number TEXT,
            notes TEXT,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS events (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            class_id INTEGER REFERENCES classes(id) ON DELETE SET NULL,
            title TEXT NOT NULL,
            description TEXT,
            event_date TEXT NOT NULL,
            event_time TEXT,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS calendar_notes (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            note_date TEXT NOT NULL,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS token_logs (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            amount INTEGER NOT NULL,
            action TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS ai_logs (
            id SERIAL PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            prompt_summary TEXT NOT NULL,
            response_text TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS audit_logs (
            id SERIAL PRIMARY KEY,
            user_id INTEGER,
            actor_email TEXT,
            action TEXT NOT NULL,
            details TEXT,
            ip_address TEXT,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS sessions (
            token TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            role TEXT NOT NULL,
            email TEXT NOT NULL,
            name TEXT NOT NULL,
            csrf_token TEXT NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS api_rate_limits (
            bucket_key TEXT PRIMARY KEY,
            window_started_at DOUBLE PRECISION NOT NULL,
            attempt_count INTEGER NOT NULL DEFAULT 0,
            blocked_until DOUBLE PRECISION NOT NULL DEFAULT 0,
            updated_at DOUBLE PRECISION NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS user_links (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            url TEXT NOT NULL,
            created_at TEXT NOT NULL,
            is_default BOOLEAN NOT NULL DEFAULT FALSE,
            UNIQUE (teacher_id, url)
        )""",
        """CREATE TABLE IF NOT EXISTS teacher_link_settings (
            teacher_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            initialized_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS teacher_monthly_points (
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            month TEXT NOT NULL,
            points INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY (teacher_id, month)
        )""",
        """CREATE TABLE IF NOT EXISTS app_migrations (
            name TEXT PRIMARY KEY,
            applied_at TEXT NOT NULL
        )"""
    ]
    for stmt in ddl_statements:
        conn.execute(stmt)
    conn.execute("ALTER TABLE user_links ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE")

    token_migration = conn.execute(
        "INSERT INTO app_migrations (name, applied_at) VALUES (?, ?) ON CONFLICT (name) DO NOTHING RETURNING name",
        ("teacher-token-grant-1000", datetime.now().isoformat()),
    ).fetchone()
    if token_migration:
        conn.execute(
            "UPDATE users SET tokens_remaining = ?, tokens_monthly_limit = ?, token_reset_month = ? WHERE role = 'teacher'",
            (MONTHLY_TOKEN_GRANT, MONTHLY_TOKEN_GRANT, datetime.now().strftime("%Y-%m")),
        )

    if seed_admin:
        # Seed the local demo admin only for direct/local server startup.
        now_str = datetime.now().isoformat()
        cur_month = datetime.now().strftime("%Y-%m")
        cur_date = date.today().isoformat()
        admin = conn.execute("SELECT id FROM users WHERE role = 'admin'").fetchone()
        if not admin:
            conn.execute(
                """INSERT INTO users (name, email, password_hash, role, status, email_verified,
                   tokens_remaining, tokens_monthly_limit, token_reset_month,
                   ai_used_today, ai_daily_limit, ai_reset_date, created_at)
                   VALUES (?, ?, ?, 'admin', 'approved', 1, 999999, 999999, ?, 0, 999, ?, ?)""",
                ("Sistem Yöneticisi", "admin@ogretmenajandasi.local", hash_password("Admin123!"), cur_month, cur_date, now_str),
            )
    conn.commit()
    conn.close()


def log_audit(user_id, actor_email, action, details, ip):
    try:
        conn = get_db()
        conn.execute(
            "INSERT INTO audit_logs (user_id, actor_email, action, details, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)",
            (user_id, actor_email, action, details, ip, datetime.now().isoformat()),
        )
        conn.commit()
        conn.close()
    except Exception:
        pass


def reset_user_limits_if_needed(conn, user):
    cur_month = datetime.now().strftime("%Y-%m")
    cur_date = date.today().isoformat()
    updated = False
    tokens_remaining = user["tokens_remaining"]
    ai_used_today = user["ai_used_today"]

    if user["token_reset_month"] != cur_month:
        tokens_remaining = user["tokens_monthly_limit"]
        conn.execute(
            "UPDATE users SET tokens_remaining = ?, token_reset_month = ? WHERE id = ?",
            (tokens_remaining, cur_month, user["id"]),
        )
        updated = True

    if user["ai_reset_date"] != cur_date:
        ai_used_today = 0
        conn.execute(
            "UPDATE users SET ai_used_today = 0, ai_reset_date = ? WHERE id = ?",
            (cur_date, user["id"]),
        )
        updated = True

    if updated:
        conn.commit()
    return tokens_remaining, ai_used_today


def increment_rate_limit(bucket_key, now, window_seconds, lock_after=0, lock_seconds=0):
    conn = get_db()
    try:
        row = conn.execute(
            """INSERT INTO api_rate_limits
               (bucket_key, window_started_at, attempt_count, blocked_until, updated_at)
               VALUES (?, ?, 1, 0, ?)
               ON CONFLICT (bucket_key) DO UPDATE SET
                 window_started_at = CASE
                   WHEN EXCLUDED.window_started_at - api_rate_limits.window_started_at >= ?
                   THEN EXCLUDED.window_started_at ELSE api_rate_limits.window_started_at END,
                 attempt_count = CASE
                   WHEN EXCLUDED.window_started_at - api_rate_limits.window_started_at >= ?
                   THEN 1 ELSE api_rate_limits.attempt_count + 1 END,
                 blocked_until = CASE
                   WHEN EXCLUDED.window_started_at - api_rate_limits.window_started_at >= ? THEN 0
                   WHEN ? > 0 AND api_rate_limits.attempt_count + 1 >= ?
                   THEN EXCLUDED.updated_at + ? ELSE api_rate_limits.blocked_until END,
                 updated_at = EXCLUDED.updated_at
               RETURNING attempt_count, blocked_until""",
            (bucket_key, now, now, window_seconds, window_seconds, window_seconds,
             lock_after, lock_after, lock_seconds),
        ).fetchone()
        if secrets.randbelow(100) == 0:
            conn.execute("DELETE FROM api_rate_limits WHERE updated_at < ?", (now - 86400,))
        conn.commit()
        return dict(row)
    finally:
        conn.close()


def login_locked_until(bucket_key):
    conn = get_db()
    try:
        row = conn.execute(
            "SELECT blocked_until FROM api_rate_limits WHERE bucket_key = ?",
            (bucket_key,),
        ).fetchone()
        return row["blocked_until"] if row else 0
    finally:
        conn.close()


def clear_login_limit(bucket_key):
    conn = get_db()
    try:
        conn.execute("DELETE FROM api_rate_limits WHERE bucket_key = ?", (bucket_key,))
        conn.commit()
    finally:
        conn.close()


class GeminiAPIError(Exception):
    def __init__(self, status_code=None, provider_message=""):
        self.status_code = status_code
        self.provider_message = provider_message


def generate_gemini_analysis(topic, api_key):
    model = os.environ.get("GEMINI_MODEL", "gemini-3.8-flash")
    payload = {
        "systemInstruction": {
            "parts": [{
                "text": (
                    "Türkçe yanıt veren bir öğretmen asistanısın. Öğretmenin sınıf veya ders "
                    "konusuna göre uygulanabilir, kapsayıcı ve yaş düzeyine uygun öneriler ver. "
                    "Tanı koyma; öğrenciler hakkında kesin yargılardan kaçın. Yanıtı kısa başlıklar "
                    "ve maddelerle düzenle."
                )}
            ]
        },
        "contents": [{"role": "user", "parts": [{"text": topic}]}],
        "generationConfig": {"temperature": 1.0, "maxOutputTokens": 1000},
    }
    request = Request(
        f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent",
        data=json.dumps(payload, ensure_ascii=False).encode("utf-8"),
        headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
        method="POST",
    )
    try:
        with urlopen(request, timeout=30) as response:
            data = json.loads(response.read().decode("utf-8"))
    except HTTPError as exc:
        provider_message = ""
        try:
            error_data = json.loads(exc.read().decode("utf-8", errors="replace"))
            provider_message = ((error_data.get("error") or {}).get("message") or "")[:240]
        except Exception:
            pass
        raise GeminiAPIError(exc.code, provider_message) from None
    except (URLError, TimeoutError):
        raise GeminiAPIError() from None
    except (UnicodeDecodeError, json.JSONDecodeError):
        raise GeminiAPIError() from None

    candidates = data.get("candidates") or []
    if not candidates:
        raise GeminiAPIError()
    parts = (candidates[0].get("content") or {}).get("parts") or []
    analysis = "\n".join(part.get("text", "") for part in parts if part.get("text")).strip()
    if not analysis:
        raise GeminiAPIError()
    return analysis


def release_ai_reservation(user_id):
    conn = get_db()
    try:
        conn.execute(
            "UPDATE users SET tokens_remaining = LEAST(tokens_monthly_limit, tokens_remaining + ?) WHERE id = ?",
            (AI_ANALYSIS_COST, user_id),
        )
        conn.execute(
            "INSERT INTO token_logs (user_id, amount, action, created_at) VALUES (?, ?, 'AI_ANALYSIS_REFUND', ?)",
            (user_id, AI_ANALYSIS_COST, datetime.now().isoformat()),
        )
        conn.commit()
    finally:
        conn.close()


class AppHandler(BaseHTTPRequestHandler):
    def log_message(self, format, *args):
        pass  # Keep console clean

    def send_json(self, status, data):
        body = json.dumps(data, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("X-Frame-Options", "DENY")
        self.send_header("Content-Security-Policy", "default-src 'self'; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline'; img-src 'self' data:;")
        self.end_headers()
        self.wfile.write(body)

    def check_rate_limit(self):
        if not urlparse(self.path).path.startswith("/api/"):
            return True
        ip = self.client_address[0]
        now = time.time()
        ip_hash = hashlib.sha256(ip.encode("utf-8")).hexdigest()
        rate = increment_rate_limit(f"request:{ip_hash}", now, 60)
        if rate["attempt_count"] > 120:
            self.send_json(429, {"error": "Çok fazla istek gönderdiniz. Lütfen bir dakika bekleyin."})
            return False
        return True

    def read_json_body(self):
        length = int(self.headers.get("Content-Length", 0))
        if length > 5 * 1024 * 1024:
            return None
        raw = self.rfile.read(length)
        return json.loads(raw.decode("utf-8")) if raw else {}

    def get_session(self):
        auth = self.headers.get("Authorization", "")
        token = auth.replace("Bearer ", "").strip()
        if not token:
            return None
        conn = get_db()
        row = conn.execute("SELECT * FROM sessions WHERE token = ?", (token,)).fetchone()
        if not row:
            conn.close()
            return None
        if time.time() > row["expires_at"]:
            conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
            conn.commit()
            conn.close()
            return None
        new_exp = time.time() + SESSION_TIMEOUT_SEC
        conn.execute("UPDATE sessions SET expires_at = ? WHERE token = ?", (new_exp, token))
        conn.commit()
        conn.close()
        return dict(row)

    def verify_csrf(self, sess):
        csrf = self.headers.get("X-CSRF-Token", "")
        return csrf and csrf == sess.get("csrf_token")

    def do_GET(self):
        if not self.check_rate_limit():
            return
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/captcha":
            a = secrets.randbelow(9) + 1
            b = secrets.randbelow(9) + 1
            cid = secrets.token_hex(12)
            CAPTCHAS[cid] = {"answer": str(a + b), "expires_at": time.time() + 300}
            return self.send_json(200, {"captcha_id": cid, "question": f"{a} + {b} = ?"})

        if path == "/api/me":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Oturum geçersiz veya süresi doldu."})
            conn = get_db()
            user = conn.execute("SELECT * FROM users WHERE id = ?", (sess["user_id"],)).fetchone()
            if not user:
                conn.close()
                return self.send_json(401, {"error": "Kullanıcı bulunamadı."})
            tokens_rem, ai_used = reset_user_limits_if_needed(conn, user)
            conn.close()
            return self.send_json(200, {
                "id": user["id"],
                "name": user["name"],
                "email": user["email"],
                "role": user["role"],
                "status": user["status"],
                "tokens_remaining": tokens_rem,
                "tokens_monthly_limit": user["tokens_monthly_limit"],
                "ai_used_today": ai_used,
                "ai_daily_limit": user["ai_daily_limit"],
                "csrf_token": sess["csrf_token"],
            })

        if path == "/api/classes":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            conn = get_db()
            classes = [dict(r) for r in conn.execute("SELECT * FROM classes WHERE teacher_id = ? ORDER BY id DESC", (sess["user_id"],)).fetchall()]
            students = [dict(r) for r in conn.execute("SELECT * FROM students WHERE teacher_id = ? ORDER BY name ASC", (sess["user_id"],)).fetchall()]
            conn.close()
            return self.send_json(200, {"classes": classes, "students": students})

        if path == "/api/leaderboard":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            month = datetime.now().strftime("%Y-%m")
            conn = get_db()
            rows = conn.execute(
                """SELECT u.id, u.name, COALESCE(p.points, 0) AS points
                   FROM users u LEFT JOIN teacher_monthly_points p
                     ON p.teacher_id = u.id AND p.month = ?
                   WHERE u.role = 'teacher' AND u.status = 'approved'
                   ORDER BY points DESC, u.name ASC LIMIT 10""",
                (month,),
            ).fetchall()
            own = conn.execute(
                "SELECT COALESCE(points, 0) AS points FROM teacher_monthly_points WHERE teacher_id = ? AND month = ?",
                (sess["user_id"], month),
            ).fetchone()
            conn.close()
            return self.send_json(200, {
                "month": month,
                "teachers": [{"rank": rank, **dict(row)} for rank, row in enumerate(rows, 1)],
                "own_points": own["points"] if own else 0,
            })

        if path == "/api/events":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            conn = get_db()
            rows = [dict(r) for r in conn.execute(
                """SELECT e.*, c.name as class_name FROM events e
                   LEFT JOIN classes c ON e.class_id = c.id AND c.teacher_id = e.teacher_id
                   WHERE e.teacher_id = ? ORDER BY e.event_date ASC, e.event_time ASC""",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"events": rows})

        if path == "/api/notes":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            conn = get_db()
            rows = [dict(r) for r in conn.execute(
                "SELECT * FROM calendar_notes WHERE teacher_id = ? ORDER BY note_date DESC, id DESC",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"notes": rows})

        if path == "/api/links":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            conn = get_db()
            seeded = conn.execute(
                "INSERT INTO teacher_link_settings (teacher_id, initialized_at) VALUES (?, ?) ON CONFLICT (teacher_id) DO NOTHING",
                (sess["user_id"], datetime.now().isoformat()),
            )
            if seeded.rowcount == 1:
                for title, url in DEFAULT_USEFUL_LINKS:
                    conn.execute(
                        "INSERT INTO user_links (teacher_id, title, url, created_at, is_default) VALUES (?, ?, ?, ?, TRUE) ON CONFLICT (teacher_id, url) DO NOTHING",
                        (sess["user_id"], title, url, datetime.now().isoformat()),
                    )
            conn.commit()
            rows = [dict(r) for r in conn.execute(
                "SELECT id, title, url, created_at, is_default FROM user_links WHERE teacher_id = ? ORDER BY is_default DESC, id DESC",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"links": rows})

        if path == "/api/admin/overview":
            sess = self.get_session()
            if not sess or sess["role"] != "admin":
                return self.send_json(403, {"error": "Yönetici yetkisi gerekli."})
            conn = get_db()
            users = [dict(r) for r in conn.execute(
                "SELECT id, name, email, role, status, email_verified, certificate_path, tokens_remaining, tokens_monthly_limit, ai_used_today, ai_daily_limit, created_at FROM users WHERE role = 'teacher' ORDER BY id DESC"
            ).fetchall()]
            audit_logs = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50").fetchall()]
            token_logs = [dict(r) for r in conn.execute("SELECT t.*, u.email FROM token_logs t JOIN users u ON t.user_id = u.id ORDER BY t.id DESC LIMIT 50").fetchall()]
            all_classes = [dict(r) for r in conn.execute("SELECT c.*, u.name as teacher_name FROM classes c JOIN users u ON c.teacher_id = u.id ORDER BY c.id DESC LIMIT 50").fetchall()]
            all_events = [dict(r) for r in conn.execute("SELECT e.*, u.name as teacher_name FROM events e JOIN users u ON e.teacher_id = u.id ORDER BY e.event_date DESC LIMIT 50").fetchall()]
            conn.close()
            return self.send_json(200, {
                "users": users,
                "audit_logs": audit_logs,
                "token_logs": token_logs,
                "all_classes": all_classes,
                "all_events": all_events,
            })

        # Static files
        if path == "/" or path == "/admin-giris":
            file_path = os.path.join(PUBLIC_DIR, "index.html")
        else:
            safe_path = os.path.normpath(path.lstrip("/"))
            if safe_path.startswith(".."):
                return self.send_json(403, {"error": "Geçersiz yol."})
            file_path = os.path.join(PUBLIC_DIR, safe_path)

        if os.path.isfile(file_path):
            mime, _ = mimetypes.guess_type(file_path)
            with open(file_path, "rb") as f:
                content = f.read()
            self.send_response(200)
            self.send_header("Content-Type", mime or "application/octet-stream")
            self.send_header("Content-Length", str(len(content)))
            self.end_headers()
            self.wfile.write(content)
            return

        self.send_json(404, {"error": "Sayfa bulunamadı."})

    def do_POST(self):
        if not self.check_rate_limit():
            return
        path = urlparse(self.path).path
        ip = self.client_address[0]

        try:
            data = self.read_json_body()
        except Exception:
            return self.send_json(400, {"error": "Geçersiz JSON verisi."})

        def verify_captcha():
            cid = data.get("captcha_id", "")
            ans = str(data.get("captcha_answer", "")).strip()
            cap = CAPTCHAS.pop(cid, None)
            if not cap or time.time() > cap["expires_at"] or cap["answer"] != ans:
                return False
            return True

        if path == "/api/register":
            name = (data.get("name") or "").strip()
            email = (data.get("email") or "").strip().lower()
            password = data.get("password") or ""

            if not name or not re.match(r"^[^@]+@[^@]+\.[^@]+$", email):
                return self.send_json(400, {"error": "Geçerli bir ad ve e-posta adresi girin."})
            if len(password) < 8:
                return self.send_json(400, {"error": "Şifre en az 8 karakter olmalıdır."})

            safe_cert = ""

            now_str = datetime.now().isoformat()
            cur_month = datetime.now().strftime("%Y-%m")
            cur_date = date.today().isoformat()

            conn = get_db()
            try:
                conn.execute(
                    """INSERT INTO users (name, email, password_hash, role, status, email_verified,
                       verification_code, certificate_path, tokens_remaining, tokens_monthly_limit,
                       token_reset_month, ai_used_today, ai_daily_limit, ai_reset_date, created_at)
                       VALUES (?, ?, ?, 'teacher', 'pending', 1, NULL, ?, 1000, 1000, ?, 0, 1, ?, ?)""",
                    (name, email, hash_password(password), safe_cert, cur_month, cur_date, now_str),
                )
                conn.commit()
            except psycopg.errors.UniqueViolation:
                conn.close()
                return self.send_json(400, {"error": "Bu e-posta adresi zaten kayıtlı."})
            conn.close()
            log_audit(None, email, "REGISTER", "Yeni öğretmen kaydı oluşturuldu", ip)
            return self.send_json(201, {
                "message": "Kayıt oluşturuldu. Yönetici onayı bekleniyor.",
            })

        if path == "/api/login":
            email = (data.get("email") or "").strip().lower()
            password = data.get("password") or ""
            is_admin_portal = bool(data.get("admin_portal", False))

            lock_key = hashlib.sha256(f"{ip}:{email}".encode("utf-8")).hexdigest()
            login_bucket = f"login:{lock_key}"
            if time.time() < login_locked_until(login_bucket):
                return self.send_json(429, {"error": "Çok fazla hatalı deneme. Hesap geçici olarak kilitlendi."})

            conn = get_db()
            user = conn.execute(
                "SELECT * FROM users WHERE lower(email) = ?",
                (email,),
            ).fetchone()
            conn.close()

            if not user or not verify_password(password, user["password_hash"]):
                increment_rate_limit(login_bucket, time.time(), 300, lock_after=5, lock_seconds=300)
                log_audit(None, email, "LOGIN_FAILED", "Hatalı giriş denemesi", ip)
                return self.send_json(401, {"error": "E-posta veya şifre hatalı."})

            if is_admin_portal and user["role"] != "admin":
                return self.send_json(403, {"error": "Bu panel yalnızca yöneticiler içindir."})
            if not is_admin_portal and user["role"] == "admin":
                return self.send_json(403, {"error": "Yöneticiler gizli yönetici panelinden giriş yapmalıdır."})
            if user["role"] != "admin" and user["status"] != "approved":
                return self.send_json(403, {"error": f"Hesap durumunuz: {user['status']}. Yönetici onayı gereklidir."})

            clear_login_limit(login_bucket)

            token = secrets.token_hex(24)
            csrf = secrets.token_hex(16)
            session_conn = get_db()
            session_conn.execute(
                """INSERT INTO sessions
                   (token, user_id, role, email, name, csrf_token, expires_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?)""",
                (token, user["id"], user["role"], user["email"], user["name"], csrf,
                 time.time() + SESSION_TIMEOUT_SEC),
            )
            session_conn.commit()
            session_conn.close()
            log_audit(user["id"], email, "LOGIN_SUCCESS", f"Rol: {user['role']}", ip)
            return self.send_json(200, {"token": token, "csrf_token": csrf, "role": user["role"]})

        if path == "/api/logout":
            auth = self.headers.get("Authorization", "").replace("Bearer ", "").strip()
            sess = self.get_session()
            conn = get_db()
            conn.execute("DELETE FROM sessions WHERE token = ?", (auth,))
            conn.commit()
            conn.close()
            if sess:
                log_audit(sess["user_id"], sess["email"], "LOGOUT", "Oturum kapatıldı", ip)
            return self.send_json(200, {"message": "Çıkış yapıldı."})

        # Authenticated endpoints below
        sess = self.get_session()
        if not sess:
            return self.send_json(401, {"error": "Oturum süresi doldu."})
        if not self.verify_csrf(sess):
            return self.send_json(403, {"error": "CSRF doğrulaması başarısız."})

        if path == "/api/links":
            title = (data.get("title") or "").strip()
            url = (data.get("url") or "").strip()
            parsed_url = urlparse(url)
            if not title or len(title) > 120:
                return self.send_json(400, {"error": "Bağlantı başlığı 1-120 karakter olmalıdır."})
            if len(url) > 2048 or parsed_url.scheme not in ("http", "https") or not parsed_url.netloc:
                return self.send_json(400, {"error": "Geçerli bir http veya https bağlantısı girin."})
            conn = get_db()
            try:
                conn.execute(
                    "INSERT INTO user_links (teacher_id, title, url, created_at) VALUES (?, ?, ?, ?)",
                    (sess["user_id"], title, url, datetime.now().isoformat()),
                )
                conn.commit()
            except psycopg.errors.UniqueViolation:
                conn.close()
                return self.send_json(400, {"error": "Bu bağlantı listenizde zaten var."})
            conn.close()
            return self.send_json(201, {"message": "Bağlantı eklendi."})

        if path == "/api/classes":
            name = (data.get("name") or "").strip()
            grade = (data.get("grade") or "").strip()
            if not name:
                return self.send_json(400, {"error": "Sınıf adı zorunludur."})
            conn = get_db()
            conn.execute(
                "INSERT INTO classes (teacher_id, name, grade, created_at) VALUES (?, ?, ?, ?)",
                (sess["user_id"], name, grade, datetime.now().isoformat()),
            )
            conn.commit()
            conn.close()
            return self.send_json(201, {"message": "Sınıf oluşturuldu."})

        if path == "/api/students":
            class_id = data.get("class_id")
            name = (data.get("name") or "").strip()
            student_number = (data.get("student_number") or "").strip()
            if not class_id or not name:
                return self.send_json(400, {"error": "Sınıf ve öğrenci adı zorunludur."})
            try:
                class_id = int(class_id)
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Seçilen sınıf geçersiz."})
            conn = get_db()
            valid_class = conn.execute(
                "SELECT id FROM classes WHERE id = ? AND teacher_id = ?",
                (class_id, sess["user_id"]),
            ).fetchone()
            if not valid_class:
                conn.close()
                return self.send_json(400, {"error": "Seçilen sınıf bulunamadı."})
            conn.execute(
                "INSERT INTO students (teacher_id, class_id, name, student_number, notes, created_at) VALUES (?, ?, ?, ?, '', ?)",
                (sess["user_id"], class_id, name, student_number, datetime.now().isoformat()),
            )
            conn.commit()
            conn.close()
            log_audit(sess["user_id"], sess["email"], "STUDENT_CREATE", f"Öğrenci: {name} (Sınıf ID: {class_id})", ip)
            return self.send_json(201, {"message": "Öğrenci eklendi."})

        if path == "/api/events":
            title = (data.get("title") or "").strip()
            event_date = (data.get("event_date") or "").strip()
            event_time = (data.get("event_time") or "").strip()
            description = (data.get("description") or "").strip()
            class_id = data.get("class_id") or None
            if not title or not event_date:
                return self.send_json(400, {"error": "Etkinlik başlığı ve tarihi zorunludur."})
            if class_id is not None:
                try:
                    class_id = int(class_id)
                except (TypeError, ValueError):
                    return self.send_json(400, {"error": "Seçilen sınıf geçersiz."})

            conn = get_db()
            if class_id is not None:
                valid_class = conn.execute(
                    "SELECT id FROM classes WHERE id = ? AND teacher_id = ?",
                    (class_id, sess["user_id"]),
                ).fetchone()
                if not valid_class:
                    conn.close()
                    return self.send_json(400, {"error": "Seçilen sınıf bulunamadı."})
            now = datetime.now()
            conn.execute(
                "INSERT INTO events (teacher_id, class_id, title, description, event_date, event_time, created_at) VALUES (?, ?, ?, ?, ?, ?, ?) RETURNING id",
                (sess["user_id"], class_id, title, description, event_date, event_time, now.isoformat()),
            ).fetchone()
            conn.execute(
                """INSERT INTO teacher_monthly_points (teacher_id, month, points) VALUES (?, ?, ?)
                   ON CONFLICT (teacher_id, month) DO UPDATE SET points = teacher_monthly_points.points + EXCLUDED.points""",
                (sess["user_id"], now.strftime("%Y-%m"), EVENT_REWARD_POINTS),
            )
            points = conn.execute(
                "SELECT points FROM teacher_monthly_points WHERE teacher_id = ? AND month = ?",
                (sess["user_id"], now.strftime("%Y-%m")),
            ).fetchone()["points"]
            conn.commit()
            conn.close()
            return self.send_json(201, {
                "message": f"Etkinlik oluşturuldu. Bu ayki öğretmen puanınız: {points} (+{EVENT_REWARD_POINTS}).",
                "monthly_points": points,
            })

        if path == "/api/notes":
            note_date = (data.get("note_date") or "").strip()
            title = (data.get("title") or "").strip()
            content = (data.get("content") or "").strip()
            if not note_date or not title or not content:
                return self.send_json(400, {"error": "Tarih, başlık ve not içeriği zorunludur."})
            now_str = datetime.now().isoformat()
            conn = get_db()
            conn.execute(
                "INSERT INTO calendar_notes (teacher_id, note_date, title, content, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)",
                (sess["user_id"], note_date, title, content, now_str, now_str),
            )
            conn.commit()
            conn.close()
            return self.send_json(201, {"message": "Not eklendi."})

        if path == "/api/ai-analyze":
            topic = (data.get("topic") or "").strip()
            if not topic:
                return self.send_json(400, {"error": "Analiz konusu girin."})
            if len(topic) > 3000:
                return self.send_json(400, {"error": "Analiz konusu en fazla 3000 karakter olabilir."})
            api_key = (
                os.environ.get("GEMINI_API_KEY")
                or os.environ.get("Gemini_API_Key")
                or os.environ.get("GOOGLE_API_KEY")
            )
            if not api_key:
                return self.send_json(503, {"error": "AI servisi yapılandırılmamış. Vercel Gemini API anahtarını kontrol edin."})

            conn = get_db()
            user = conn.execute("SELECT * FROM users WHERE id = ?", (sess["user_id"],)).fetchone()
            reset_user_limits_if_needed(conn, user)
            reservation = conn.execute(
                """UPDATE users SET tokens_remaining = tokens_remaining - ?
                   WHERE id = ? AND tokens_remaining >= ?
                   RETURNING tokens_remaining""",
                (AI_ANALYSIS_COST, sess["user_id"], AI_ANALYSIS_COST),
            ).fetchone()
            if not reservation:
                conn.execute(
                    "INSERT INTO token_logs (user_id, amount, action, created_at) VALUES (?, 0, 'LIMIT_EXCEEDED_AI_TOKENS', ?)",
                    (sess["user_id"], datetime.now().isoformat()),
                )
                conn.commit()
                conn.close()
                return self.send_json(403, {"error": f"AI analizi için {AI_ANALYSIS_COST} token gerekir. Token bakiyeniz yetersiz."})
            conn.execute(
                "INSERT INTO token_logs (user_id, amount, action, created_at) VALUES (?, ?, 'AI_ANALYSIS', ?)",
                (sess["user_id"], -AI_ANALYSIS_COST, datetime.now().isoformat()),
            )
            conn.commit()
            conn.close()

            try:
                analysis = generate_gemini_analysis(topic, api_key)
            except GeminiAPIError as exc:
                release_ai_reservation(sess["user_id"])
                if exc.status_code == 429:
                    return self.send_json(503, {"error": "Gemini kullanım sınırına ulaştı. Bir süre sonra tekrar deneyin."})
                if exc.status_code in (401, 403):
                    return self.send_json(503, {"error": "Gemini API anahtarı veya proje erişimi geçersiz."})
                if exc.status_code == 400:
                    detail = f" Gemini yanıtı: {exc.provider_message}" if exc.provider_message else ""
                    return self.send_json(502, {"error": f"Gemini isteği reddetti (400). Vercel'deki Gemini API anahtarını ve model ayarını kontrol edin.{detail}"})
                if exc.status_code == 404:
                    detail = f" Gemini yanıtı: {exc.provider_message}" if exc.provider_message else ""
                    return self.send_json(502, {"error": f"Gemini model veya API adresi bulunamadı (404).{detail}"})
                if exc.status_code and exc.status_code >= 500:
                    return self.send_json(503, {"error": f"Gemini geçici olarak yanıt vermiyor (HTTP {exc.status_code}). Biraz sonra tekrar deneyin."})
                if exc.status_code is None:
                    return self.send_json(504, {"error": "Gemini'ye bağlanılamadı veya istek zaman aşımına uğradı. Biraz sonra tekrar deneyin."})
                return self.send_json(502, {"error": f"Gemini isteği tamamlanamadı (HTTP {exc.status_code}). Lütfen Vercel Gemini ayarlarını kontrol edin."})
            except Exception:
                release_ai_reservation(sess["user_id"])
                return self.send_json(502, {"error": "AI analizi tamamlanamadı. Lütfen tekrar deneyin."})

            conn = get_db()
            balance = conn.execute("SELECT tokens_remaining FROM users WHERE id = ?", (sess["user_id"],)).fetchone()["tokens_remaining"]
            conn.close()
            return self.send_json(200, {"analysis": analysis, "tokens_remaining": balance, "token_cost": AI_ANALYSIS_COST})

        if path == "/api/admin/user-action":
            if sess["role"] != "admin":
                return self.send_json(403, {"error": "Yönetici yetkisi gerekli."})
            target_id = data.get("user_id")
            action = data.get("action")
            conn = get_db()
            if action == "approve":
                conn.execute(
                    "UPDATE users SET status = 'approved', email_verified = 1 WHERE id = ? AND role = 'teacher'",
                    (target_id,),
                )
            elif action == "passive":
                conn.execute("UPDATE users SET status = 'passive' WHERE id = ? AND role = 'teacher'", (target_id,))
            elif action == "reject":
                conn.execute("UPDATE users SET status = 'rejected' WHERE id = ? AND role = 'teacher'", (target_id,))
            elif action == "delete":
                conn.execute("DELETE FROM users WHERE id = ? AND role = 'teacher'", (target_id,))
            elif action == "add_tokens":
                amount = int(data.get("amount", 0))
                conn.execute("UPDATE users SET tokens_remaining = GREATEST(0, tokens_remaining + ?) WHERE id = ?", (amount, target_id))
                conn.execute(
                    "INSERT INTO token_logs (user_id, amount, action, created_at) VALUES (?, ?, 'ADMIN_ADJUSTMENT', ?)",
                    (target_id, amount, datetime.now().isoformat()),
                )
            conn.commit()
            conn.close()
            log_audit(sess["user_id"], sess["email"], f"ADMIN_{action.upper()}", f"Hedef Kullanıcı ID: {target_id}", ip)
            return self.send_json(200, {"message": "İşlem başarıyla uygulandı."})

        if path == "/api/admin/backup":
            if sess["role"] != "admin":
                return self.send_json(403, {"error": "Yönetici yetkisi gerekli."})
            b_name = f"backup_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
            b_path = os.path.join(BACKUP_DIR, b_name)
            conn = get_db()
            backup_data = {}
            for tbl in ("users", "classes", "students", "events", "calendar_notes", "user_links", "teacher_link_settings", "token_logs", "ai_logs", "audit_logs"):
                rows = conn.execute(f"SELECT * FROM {tbl}").fetchall()
                backup_data[tbl] = [dict(r) for r in rows]
            conn.close()
            with open(b_path, "w", encoding="utf-8") as dst:
                json.dump(backup_data, dst, ensure_ascii=False, indent=2)
            log_audit(sess["user_id"], sess["email"], "DB_BACKUP", f"PostgreSQL Yedeği: {b_name}", ip)
            return self.send_json(200, {"message": f"Veritabanı yedeği alındı: {b_name}"})

        self.send_json(404, {"error": "Bilinmeyen uç nokta."})

    def do_PUT(self):
        if not self.check_rate_limit():
            return
        sess = self.get_session()
        if not sess or not self.verify_csrf(sess):
            return self.send_json(401, {"error": "Yetkisiz işlem."})
        path = urlparse(self.path).path
        data = self.read_json_body()
        conn = get_db()

        if path.startswith("/api/links/"):
            link_id = path.split("/")[-1]
            title = (data.get("title") or "").strip()
            url = (data.get("url") or "").strip()
            parsed_url = urlparse(url)
            if not link_id.isdigit():
                conn.close()
                return self.send_json(400, {"error": "Geçersiz bağlantı."})
            if not title or len(title) > 120:
                conn.close()
                return self.send_json(400, {"error": "Bağlantı başlığı 1-120 karakter olmalıdır."})
            if len(url) > 2048 or parsed_url.scheme not in ("http", "https") or not parsed_url.netloc:
                conn.close()
                return self.send_json(400, {"error": "Geçerli bir http veya https bağlantısı girin."})
            try:
                updated = conn.execute(
                    "UPDATE user_links SET title = ?, url = ? WHERE id = ? AND teacher_id = ?",
                    (title, url, link_id, sess["user_id"]),
                )
                if updated.rowcount == 0:
                    conn.close()
                    return self.send_json(404, {"error": "Bağlantı bulunamadı."})
                conn.commit()
            except psycopg.errors.UniqueViolation:
                conn.close()
                return self.send_json(400, {"error": "Bu bağlantı listenizde zaten var."})
            conn.close()
            return self.send_json(200, {"message": "Bağlantı güncellendi."})

        if path.startswith("/api/students/"):
            sid = path.split("/")[-1]
            class_id = data.get("class_id")
            name = (data.get("name") or "").strip()
            if class_id:
                try:
                    class_id = int(class_id)
                except (TypeError, ValueError):
                    conn.close()
                    return self.send_json(400, {"error": "Seçilen sınıf geçersiz."})
                valid_class = conn.execute(
                    "SELECT id FROM classes WHERE id = ? AND teacher_id = ?",
                    (class_id, sess["user_id"]),
                ).fetchone()
                if not valid_class:
                    conn.close()
                    return self.send_json(400, {"error": "Seçilen sınıf bulunamadı."})
            if class_id and name:
                conn.execute("UPDATE students SET class_id = ?, name = ? WHERE id = ? AND teacher_id = ?", (class_id, name, sid, sess["user_id"]))
            elif class_id:
                conn.execute("UPDATE students SET class_id = ? WHERE id = ? AND teacher_id = ?", (class_id, sid, sess["user_id"]))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Öğrenci güncellendi."})

        if path.startswith("/api/events/"):
            eid = path.split("/")[-1]
            title = (data.get("title") or "").strip()
            event_date = (data.get("event_date") or "").strip()
            event_time = (data.get("event_time") or "").strip()
            description = (data.get("description") or "").strip()
            class_id = data.get("class_id") or None
            if not title or not event_date:
                conn.close()
                return self.send_json(400, {"error": "Etkinlik başlığı ve tarihi zorunludur."})
            if class_id is not None:
                try:
                    class_id = int(class_id)
                except (TypeError, ValueError):
                    conn.close()
                    return self.send_json(400, {"error": "Seçilen sınıf geçersiz."})
                valid_class = conn.execute(
                    "SELECT id FROM classes WHERE id = ? AND teacher_id = ?",
                    (class_id, sess["user_id"]),
                ).fetchone()
                if not valid_class:
                    conn.close()
                    return self.send_json(400, {"error": "Seçilen sınıf bulunamadı."})
            result = conn.execute(
                """UPDATE events SET class_id = ?, title = ?, description = ?,
                   event_date = ?, event_time = ? WHERE id = ? AND teacher_id = ?""",
                (class_id, title, description, event_date, event_time, eid, sess["user_id"]),
            )
            if result.rowcount == 0:
                conn.close()
                return self.send_json(404, {"error": "Etkinlik bulunamadı."})
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Etkinlik güncellendi."})

        if path.startswith("/api/notes/"):
            nid = path.split("/")[-1]
            title = (data.get("title") or "").strip()
            content = (data.get("content") or "").strip()
            conn.execute(
                "UPDATE calendar_notes SET title = ?, content = ?, updated_at = ? WHERE id = ? AND teacher_id = ?",
                (title, content, datetime.now().isoformat(), nid, sess["user_id"]),
            )
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Not güncellendi."})

        conn.close()
        self.send_json(404, {"error": "Bulunamadı."})

    def do_DELETE(self):
        if not self.check_rate_limit():
            return
        sess = self.get_session()
        if not sess or not self.verify_csrf(sess):
            return self.send_json(401, {"error": "Yetkisiz işlem."})
        path = urlparse(self.path).path
        conn = get_db()

        if path.startswith("/api/classes/"):
            cid = path.split("/")[-1]
            conn.execute("DELETE FROM classes WHERE id = ? AND teacher_id = ?", (cid, sess["user_id"]))
        elif path.startswith("/api/students/"):
            sid = path.split("/")[-1]
            conn.execute("DELETE FROM students WHERE id = ? AND teacher_id = ?", (sid, sess["user_id"]))
        elif path.startswith("/api/events/"):
            eid = path.split("/")[-1]
            conn.execute("DELETE FROM events WHERE id = ? AND teacher_id = ?", (eid, sess["user_id"]))
        elif path.startswith("/api/links/"):
            link_id = path.split("/")[-1]
            conn.execute("DELETE FROM user_links WHERE id = ? AND teacher_id = ?", (link_id, sess["user_id"]))
        elif path.startswith("/api/notes/"):
            nid = path.split("/")[-1]
            conn.execute("DELETE FROM calendar_notes WHERE id = ? AND teacher_id = ?", (nid, sess["user_id"]))
        else:
            conn.close()
            return self.send_json(404, {"error": "Bulunamadı."})

        conn.commit()
        conn.close()
        self.send_json(200, {"message": "Kayıt silindi."})


handler = AppHandler

if __name__ == "__main__":
    init_db()
    port = 8080
    print(f"Öğretmen Ajandası sunucusu http://localhost:{port} adresinde çalışıyor...")
    print(f"Gizli Yönetici Girişi: http://localhost:{port}/admin-giris")
    HTTPServer(("0.0.0.0", port), AppHandler).serve_forever()
