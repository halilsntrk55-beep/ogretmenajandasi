import psycopg
from psycopg.rows import dict_row
import os
import hashlib
import secrets
import json
import base64
import time
import re
import queue
import threading
import smtplib
import ssl
from email.message import EmailMessage
from email.utils import formataddr
from datetime import datetime, date, timedelta
from http.server import HTTPServer, BaseHTTPRequestHandler
from urllib.parse import urlparse, parse_qs, quote as url_quote
from urllib.request import Request, urlopen
from urllib.error import HTTPError
import mimetypes

mimetypes.add_type("application/manifest+json", ".webmanifest")
mimetypes.add_type("application/javascript", ".js")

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

SESSION_TIMEOUT_SEC = 60 * 60 * 24 * 30  # 30 days default session
REMEMBER_SESSION_TIMEOUT_SEC = 60 * 60 * 24 * 365  # 1 year persistent session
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


def get_parent_notes_cipher():
    from cryptography.fernet import Fernet
    key = os.environ.get("PARENT_NOTES_ENCRYPTION_KEY", "")
    if not key:
        raise ValueError("Veli görüşme notları için PARENT_NOTES_ENCRYPTION_KEY ayarlanmalıdır.")
    return Fernet(key.encode("ascii"))


def send_email(recipient, subject, body):
    smtp_email = os.environ.get("SMTP_EMAIL", "").strip()
    smtp_password = os.environ.get("SMTP_APP_PASSWORD", "").strip()
    if not smtp_email or not smtp_password:
        raise RuntimeError("SMTP yapılandırması eksik.")

    message = EmailMessage()
    message["Subject"] = subject
    message["From"] = formataddr(("Öğretmen Ajandası", smtp_email))
    message["To"] = recipient
    message.set_content(body)

    host = os.environ.get("SMTP_HOST", "smtp.gmail.com").strip()
    port = int(os.environ.get("SMTP_PORT", "587"))
    timeout = 10
    if port == 465:
        with smtplib.SMTP_SSL(host, port, timeout=timeout, context=ssl.create_default_context()) as smtp:
            smtp.login(smtp_email, smtp_password)
            smtp.send_message(message)
    else:
        with smtplib.SMTP(host, port, timeout=timeout) as smtp:
            smtp.starttls(context=ssl.create_default_context())
            smtp.login(smtp_email, smtp_password)
            smtp.send_message(message)


def send_password_reset_email(recipient, reset_url=None):
    if reset_url:
        body = (
            "Merhaba,\n\n"
            "Öğretmen Ajandası hesabınız için şifre yenileme isteği aldık. "
            "Yeni şifre belirlemek için aşağıdaki bağlantıyı 30 dakika içinde açın:\n\n"
            f"{reset_url}\n\n"
            "Bu bağlantı tek kullanımlıktır. İsteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz."
        )
    else:
        body = (
            "Merhaba,\n\n"
            "Bu e-posta adresi için şifre yenileme isteği alındı. "
            "Hesabınız varsa ayrı bir yenileme bağlantısı gönderilir. "
            "İsteği siz yapmadıysanız bu e-postayı yok sayabilirsiniz."
        )
    send_email(recipient, "Öğretmen Ajandası şifre yenileme", body)


_CONN_POOL = queue.LifoQueue(maxsize=8)
_MEM_RATE_LIMITS = {}
_MEM_RATE_LOCK = threading.Lock()
SCHEMA_VERSION = "schema-v2026-12-23-class-annual-plans"


def _open_raw_db():
    return psycopg.connect(DATABASE_URL, row_factory=dict_row, connect_timeout=10)


class PGConn:
    def __init__(self, conn, pooled=False):
        self._conn = conn
        self._pooled = pooled
        self._closed = False
        self._used = False

    def execute(self, sql, params=None):
        pg_sql = sql.replace("?", "%s")
        args = params or ()
        if not self._used and self._pooled:
            self._used = True
            try:
                return self._conn.execute(pg_sql, args)
            except (psycopg.OperationalError, psycopg.InterfaceError):
                try:
                    self._conn.close()
                except Exception:
                    pass
                self._conn = _open_raw_db()
                return self._conn.execute(pg_sql, args)
        self._used = True
        return self._conn.execute(pg_sql, args)

    def commit(self):
        self._conn.commit()

    def rollback(self):
        self._conn.rollback()

    def close(self):
        if self._closed:
            return
        self._closed = True
        conn = self._conn
        if conn is None:
            return
        if not self._pooled:
            conn.close()
            return
        try:
            if conn.closed or getattr(conn, "broken", False):
                conn.close()
                return
            conn.rollback()
            _CONN_POOL.put_nowait((conn, time.monotonic()))
        except Exception:
            try:
                conn.close()
            except Exception:
                pass


def get_db():
    now = time.monotonic()
    while True:
        try:
            conn, last_used = _CONN_POOL.get_nowait()
        except queue.Empty:
            break
        try:
            if conn.closed or getattr(conn, "broken", False):
                conn.close()
                continue
            conn.rollback()
            if now - last_used > 20:
                conn.execute("SELECT 1").fetchone()
                conn.rollback()
            return PGConn(conn, pooled=True)
        except Exception:
            try:
                conn.close()
            except Exception:
                pass
    return PGConn(_open_raw_db(), pooled=True)


def _seed_forum_content(conn):
    if conn.execute("SELECT COUNT(*) AS cnt FROM forum_topics").fetchone()["cnt"] > 0:
        return
    author = conn.execute("SELECT id FROM users ORDER BY id ASC LIMIT 1").fetchone()
    if not author:
        return
    uid = author["id"]
    now_str = datetime.now().isoformat()
    sample_topics = [
        (
            "Ders ve Etkinlik Paylaşımı",
            "5. Sınıf Matematik: Kesirlerle Oyunlaştırma Etkinliği",
            "Öğrencilerin kesirleri somutlaştırması için sınıfı 4 gruba ayırıp 'Kesir Pizzası' istasyonları kurdum. Her grup karton pizzaları eşit parçalara bölüp rakip gruba kesir sorusu soruyor. 40 dakikalık derste katılım %100'e çıktı.",
            "#matematik #oyunlaştırma #kesirler",
            48,
            12,
            "Harika bir fikir! Ben de 6. sınıflarda benzerini ondalık gösterimler için uyguladım, çok verimli oldu.",
        ),
        (
            "Yapay Zekâ ve Teknoloji",
            "Ders Planı Hazırlarken Yapay Zekâdan En Verimli Nasıl Yararlanılır?",
            "Kazanım kodunu, sınıf düzeyini ve süreyi (40 dk) net yazıp 'farklılaştırılmış 3 etkinlik öner' dediğinizde çok uygulanabilir taslaklar çıkıyor. Ardından kendi sınıf dinamiklerinize göre uyarlamak 5 dakika sürüyor.",
            "#yapayzeka #dersplanı #teknoloji",
            64,
            19,
            "Özellikle rubrik oluşturmada ve veli bilgilendirme taslaklarında ciddi zaman kazandırıyor.",
        ),
        (
            "Materyal Bankası",
            "8. Sınıf LGS Paragraf ve Sözel Mantık Çalışma Kâğıdı",
            "Yeni nesil sorulara geçiş için 12 soruluk kademeli bir çalışma kâğıdı hazırladım. İlk 4 soru temel anlama, sonraki 8 soru çıkarım ve sözel mantık odaklı. Cevap anahtarı da ektedir.",
            "#türkçe #lgs #materyal",
            55,
            15,
            "Emeğinize sağlık hocam, özellikle kademeli zorluk sıralaması öğrenciler için çok motive edici.",
        ),
        (
            "Materyal Bankası",
            "Proje ve Performans Görevi Değerlendirme Rubriği (4 Düzeyli)",
            "Tüm branşlara uyarlanabilen 4 düzeyli (Başlangıç, Gelişmekte, Yeterli, İleri) analitik rubrik şablonunu paylaşıyorum. Ölçütler: Araştırma, Sunum, Yaratıcılık ve Zaman Yönetimi.",
            "#rubrik #ölçmedeğerlendirme #materyal",
            39,
            10,
            "Sene başı zümre toplantısında bu şablonu temel aldık, çok işimize yaradı.",
        ),
        (
            "Sınıf Yönetimi",
            "Ders Başlangıcında Dikkat Toplama İçin 2 Dakikalık Rutinler",
            "Teneffüs dönüşü sınıfı hızlıca derse odaklamak için 'Günün Sorusu' veya '30 Saniye Sessiz Nefes + Hedef Belirleme' rutinini kullanıyorum. İlk 2 haftada alışkanlığa dönüşüyor.",
            "#sınıfyönetimi #rutin #odaklanma",
            42,
            11,
            "Günün Sorusu yöntemini sabah ilk derslerde uyguluyorum, gerçekten çok etkili.",
        ),
        (
            "Branş Grupları",
            "Fen Bilimleri: Basit Malzemelerle STEM Köprü Tasarımı",
            "Abeslang çubukları ve kâğıt bant kullanarak en fazla yük taşıyan köprü yarışması yaptık. Öğrenciler hem kuvvet-denge kavramlarını pekiştirdi hem de takım çalışması yaptı.",
            "#fenbilimleri #stem #deney",
            33,
            9,
            None,
        ),
        (
            "Duyurular",
            "TÜBİTAK 4006 Bilim Fuarları Başvuru ve Hazırlık İpuçları",
            "Bu dönem okul olarak 15 alt proje ile başvuruyoruz. Proje özetlerinde araştırma sorusunun netliği ve yöntem kısmının ölçülebilir olması değerlendirmede büyük fark yaratıyor.",
            "#tübitak #proje #duyuru",
            51,
            14,
            "Başvuracak öğretmen arkadaşlara başarılar! Özgünlük vurgusu çok önemli.",
        ),
        (
            "Öğretmenler Odası",
            "Dönem Ortası Öğrenci Motivasyonunu Yüksek Tutmak İçin Neler Yapıyorsunuz?",
            "Sınav haftaları yaklaştıkça öğrencilerde yorgunluk ve kaygı artabiliyor. Sınıf içi küçük başarı kutlamaları ve bireysel gelişim geri bildirimleri çok iyi geliyor. Sizin yöntemleriniz neler?",
            "#motivasyon #öğretmenlerodası #rehberlik",
            29,
            8,
            "Her cuma son derste 'Haftanın Küçük Zaferi' paylaşımı yapıyoruz, sınıfın enerjisini yeniliyor.",
        ),
        (
            "Öneri ve Geliştirme Alanı",
            "Öğretmen Ajandası Forumuna Eklenmesini İstediğiniz Özellikler",
            "Forum alanımız yayında! Branş bazlı alt başlıklar, dosya paylaşımı veya takvim entegrasyonu gibi geliştirme önerilerinizi bu başlık altında paylaşabilirsiniz.",
            "#öneri #geliştirme",
            25,
            7,
            None,
        ),
        (
            "Ders ve Etkinlik Paylaşımı",
            "İngilizce Dersinde Kelime Öğretimi İçin 'Tabu' ve 'Bingo' Kartları",
            "5. ve 6. sınıflarda ünite kelimelerini pekiştirmek için 15 dakikalık İngilizce Tabu oyunu oynatıyorum. Öğrenciler konuşmaktan çekinmeden eğlenerek tekrar yapıyor.",
            "#ingilizce #etkinlik #oyun",
            31,
            9,
            None,
        ),
    ]
    for cat, title, content, tags, views, likes, reply_text in sample_topics:
        row = conn.execute(
            """INSERT INTO forum_topics (teacher_id, title, content, category, tags, views, likes_count, created_at)
               VALUES (?, ?, ?, ?, ?, ?, ?, ?) RETURNING id""",
            (uid, title, content, cat, tags, views, likes, now_str),
        ).fetchone()
        if reply_text and row:
            conn.execute(
                """INSERT INTO forum_replies (topic_id, teacher_id, content, is_helpful, created_at)
                   VALUES (?, ?, ?, TRUE, ?)""",
                (row["id"], uid, reply_text, now_str),
            )
    conn.commit()


def _apply_schema(conn, seed_admin=True):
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
        """CREATE TABLE IF NOT EXISTS weekly_schedule (
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            weekday INTEGER NOT NULL CHECK (weekday BETWEEN 0 AND 4),
            period INTEGER NOT NULL CHECK (period BETWEEN 1 AND 10),
            entry_type TEXT NOT NULL DEFAULT 'lesson' CHECK (entry_type IN ('lesson', 'free', 'duty')),
            details TEXT NOT NULL DEFAULT '',
            updated_at TEXT NOT NULL,
            PRIMARY KEY (teacher_id, weekday, period)
        )""",
        """CREATE TABLE IF NOT EXISTS weekly_program_settings (
            teacher_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            academic_year TEXT NOT NULL DEFAULT '2026–2027',
            updated_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS weekly_program_rows (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            weekday TEXT NOT NULL CHECK (weekday IN ('Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar')),
            group_name TEXT NOT NULL DEFAULT '',
            program_name TEXT NOT NULL DEFAULT '',
            lesson_times TEXT NOT NULL DEFAULT '',
            weekly_hours INTEGER NOT NULL DEFAULT 0 CHECK (weekly_hours BETWEEN 0 AND 40),
            annual_plan_hours INTEGER NOT NULL DEFAULT 0 CHECK (annual_plan_hours BETWEEN 0 AND 2000),
            lesson_days INTEGER NOT NULL DEFAULT 0 CHECK (lesson_days BETWEEN 0 AND 365),
            status TEXT NOT NULL DEFAULT '',
            sort_order INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL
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
        """CREATE TABLE IF NOT EXISTS attendance_records (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            attendance_date TEXT NOT NULL,
            status TEXT NOT NULL CHECK (status IN ('present', 'absent', 'excused')),
            updated_at TEXT NOT NULL,
            UNIQUE (student_id, attendance_date)
        )""",
        """CREATE TABLE IF NOT EXISTS homework_assignments (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            class_id INTEGER NOT NULL REFERENCES classes(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            due_date TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS homework_checks (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            assignment_id INTEGER NOT NULL REFERENCES homework_assignments(id) ON DELETE CASCADE,
            student_id INTEGER NOT NULL REFERENCES students(id) ON DELETE CASCADE,
            completed BOOLEAN NOT NULL DEFAULT FALSE,
            updated_at TEXT NOT NULL,
            UNIQUE (assignment_id, student_id)
        )""",
        """CREATE TABLE IF NOT EXISTS parent_meeting_notes (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            student_id INTEGER REFERENCES students(id) ON DELETE SET NULL,
            meeting_at TEXT NOT NULL,
            encrypted_payload TEXT NOT NULL,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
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
        """CREATE TABLE IF NOT EXISTS teacher_agendas (
            teacher_id INTEGER PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            programs_json TEXT NOT NULL DEFAULT '[]',
            projects_json TEXT NOT NULL DEFAULT '[]',
            events_json TEXT NOT NULL DEFAULT '[]',
            links_json TEXT NOT NULL DEFAULT '[]',
            files_json TEXT NOT NULL DEFAULT '[]',
            revision INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL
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
        """CREATE TABLE IF NOT EXISTS forum_topics (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            content TEXT NOT NULL,
            category TEXT NOT NULL DEFAULT 'Öğretmenler Odası',
            tags TEXT NOT NULL DEFAULT '',
            views INTEGER NOT NULL DEFAULT 0,
            likes_count INTEGER NOT NULL DEFAULT 0,
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS suggestion_messages (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            category TEXT NOT NULL CHECK (category IN ('Öneri', 'İstek')),
            subject TEXT NOT NULL,
            message TEXT NOT NULL,
            status TEXT NOT NULL DEFAULT 'new' CHECK (status IN ('new', 'read')),
            created_at TEXT NOT NULL,
            read_at TEXT
        )""",
        "CREATE INDEX IF NOT EXISTS suggestion_messages_created_idx ON suggestion_messages (status, id DESC)",
        "ALTER TABLE forum_topics ADD COLUMN IF NOT EXISTS category TEXT NOT NULL DEFAULT 'Öğretmenler Odası'",
        "ALTER TABLE forum_topics ADD COLUMN IF NOT EXISTS tags TEXT NOT NULL DEFAULT ''",
        "ALTER TABLE forum_topics ADD COLUMN IF NOT EXISTS views INTEGER NOT NULL DEFAULT 0",
        "ALTER TABLE forum_topics ADD COLUMN IF NOT EXISTS likes_count INTEGER NOT NULL DEFAULT 0",
        """CREATE TABLE IF NOT EXISTS forum_replies (
            id SERIAL PRIMARY KEY,
            topic_id INTEGER NOT NULL REFERENCES forum_topics(id) ON DELETE CASCADE,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            content TEXT NOT NULL,
            is_helpful BOOLEAN NOT NULL DEFAULT FALSE,
            created_at TEXT NOT NULL
        )""",
        "ALTER TABLE forum_replies ADD COLUMN IF NOT EXISTS is_helpful BOOLEAN NOT NULL DEFAULT FALSE",
        """CREATE TABLE IF NOT EXISTS forum_topic_likes (
            topic_id INTEGER NOT NULL REFERENCES forum_topics(id) ON DELETE CASCADE,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            PRIMARY KEY (topic_id, user_id)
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
            expires_at DOUBLE PRECISION NOT NULL,
            ip_address TEXT NOT NULL DEFAULT '',
            remember_me BOOLEAN NOT NULL DEFAULT TRUE
        )""",
        """CREATE TABLE IF NOT EXISTS api_rate_limits (
            bucket_key TEXT PRIMARY KEY,
            window_started_at DOUBLE PRECISION NOT NULL,
            attempt_count INTEGER NOT NULL DEFAULT 0,
            blocked_until DOUBLE PRECISION NOT NULL DEFAULT 0,
            updated_at DOUBLE PRECISION NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS login_captchas (
            challenge_id TEXT PRIMARY KEY,
            answer_hash TEXT NOT NULL,
            expires_at DOUBLE PRECISION NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS human_verifications (
            token_hash TEXT PRIMARY KEY,
            expires_at DOUBLE PRECISION NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS password_reset_tokens (
            token_hash TEXT PRIMARY KEY,
            user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            expires_at DOUBLE PRECISION NOT NULL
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
        """CREATE TABLE IF NOT EXISTS teacher_follows (
            follower_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            followed_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            PRIMARY KEY (follower_id, followed_id),
            CHECK (follower_id <> followed_id)
        )""",
        """CREATE TABLE IF NOT EXISTS teacher_friendships (
            requester_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
            created_at TEXT NOT NULL,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (requester_id, recipient_id),
            CHECK (requester_id <> recipient_id)
        )""",
        """CREATE TABLE IF NOT EXISTS direct_messages (
            id SERIAL PRIMARY KEY,
            sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            recipient_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL,
            read_at TEXT,
            CHECK (sender_id <> recipient_id)
        )""",
        "CREATE INDEX IF NOT EXISTS direct_messages_pair_idx ON direct_messages (sender_id, recipient_id, id DESC)",
        """CREATE TABLE IF NOT EXISTS teacher_groups (
            id SERIAL PRIMARY KEY,
            owner_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            name TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            group_image TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS teacher_group_members (
            group_id INTEGER NOT NULL REFERENCES teacher_groups(id) ON DELETE CASCADE,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            added_by INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            added_at TEXT NOT NULL,
            role TEXT NOT NULL DEFAULT 'member',
            auto_sync_events BOOLEAN NOT NULL DEFAULT TRUE,
            PRIMARY KEY (group_id, teacher_id)
        )""",
        "CREATE INDEX IF NOT EXISTS teacher_group_members_teacher_idx ON teacher_group_members (teacher_id, group_id)",
        """CREATE TABLE IF NOT EXISTS teacher_group_messages (
            id SERIAL PRIMARY KEY,
            group_id INTEGER NOT NULL REFERENCES teacher_groups(id) ON DELETE CASCADE,
            sender_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            content TEXT NOT NULL,
            message_type TEXT NOT NULL DEFAULT 'text' CHECK (message_type IN ('text', 'event')),
            event_title TEXT NOT NULL DEFAULT '',
            event_date TEXT NOT NULL DEFAULT '',
            event_time TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""",
        "CREATE INDEX IF NOT EXISTS teacher_group_messages_group_idx ON teacher_group_messages (group_id, id DESC)",
        """CREATE TABLE IF NOT EXISTS teacher_group_reads (
            group_id INTEGER NOT NULL REFERENCES teacher_groups(id) ON DELETE CASCADE,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            last_read_message_id INTEGER NOT NULL DEFAULT 0,
            updated_at TEXT NOT NULL,
            PRIMARY KEY (group_id, teacher_id)
        )""",
        """CREATE TABLE IF NOT EXISTS teacher_profile_records (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            category TEXT NOT NULL CHECK (category IN ('experience', 'education', 'training', 'career', 'certificate', 'award')),
            title TEXT NOT NULL,
            institution TEXT NOT NULL DEFAULT '',
            start_date TEXT NOT NULL DEFAULT '',
            end_date TEXT NOT NULL DEFAULT '',
            description TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""",
        "CREATE INDEX IF NOT EXISTS teacher_profile_records_owner_idx ON teacher_profile_records (teacher_id, category, start_date DESC, id DESC)",
        """CREATE TABLE IF NOT EXISTS teacher_ai_contents (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            title TEXT NOT NULL,
            url TEXT NOT NULL,
            description TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""",
        "CREATE INDEX IF NOT EXISTS teacher_ai_contents_owner_idx ON teacher_ai_contents (teacher_id, id DESC)",
        """CREATE TABLE IF NOT EXISTS teacher_posts (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            category TEXT NOT NULL DEFAULT 'Genel',
            content TEXT NOT NULL DEFAULT '',
            image_data TEXT NOT NULL DEFAULT '',
            link_url TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""",
        "CREATE INDEX IF NOT EXISTS teacher_posts_created_idx ON teacher_posts (id DESC)",
        "CREATE INDEX IF NOT EXISTS teacher_posts_teacher_idx ON teacher_posts (teacher_id, id DESC)",
        """CREATE TABLE IF NOT EXISTS teacher_post_likes (
            post_id INTEGER NOT NULL REFERENCES teacher_posts(id) ON DELETE CASCADE,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            created_at TEXT NOT NULL,
            PRIMARY KEY (post_id, teacher_id)
        )""",
        """CREATE TABLE IF NOT EXISTS teacher_post_comments (
            id SERIAL PRIMARY KEY,
            post_id INTEGER NOT NULL REFERENCES teacher_posts(id) ON DELETE CASCADE,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            content TEXT NOT NULL,
            created_at TEXT NOT NULL
        )""",
        "CREATE INDEX IF NOT EXISTS teacher_post_comments_post_idx ON teacher_post_comments (post_id, id ASC)",
        """CREATE TABLE IF NOT EXISTS class_annual_plans (
            id SERIAL PRIMARY KEY,
            teacher_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            class_key TEXT NOT NULL,
            class_name TEXT NOT NULL,
            month_name TEXT NOT NULL DEFAULT '',
            week_no INTEGER NOT NULL DEFAULT 0,
            lesson_date TEXT NOT NULL DEFAULT '',
            lesson_hours INTEGER NOT NULL DEFAULT 0,
            module_name TEXT NOT NULL DEFAULT '',
            topic TEXT NOT NULL DEFAULT '',
            outcome TEXT NOT NULL DEFAULT '',
            activity TEXT NOT NULL DEFAULT '',
            materials TEXT NOT NULL DEFAULT '',
            assessment TEXT NOT NULL DEFAULT '',
            special_days TEXT NOT NULL DEFAULT '',
            created_at TEXT NOT NULL
        )""",
        """CREATE TABLE IF NOT EXISTS app_migrations (
            name TEXT PRIMARY KEY,
            applied_at TEXT NOT NULL
        )"""
    ]
    for stmt in ddl_statements:
        conn.execute(stmt)
    conn.execute("ALTER TABLE events ALTER COLUMN event_date DROP NOT NULL")
    conn.execute("ALTER TABLE events ADD COLUMN IF NOT EXISTS subtitle TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE events ADD COLUMN IF NOT EXISTS website_url TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE events ADD COLUMN IF NOT EXISTS source_agenda_key TEXT")
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS events_agenda_source_owner_unique ON events (teacher_id, source_agenda_key) WHERE source_agenda_key IS NOT NULL")
    conn.execute("ALTER TABLE user_links ADD COLUMN IF NOT EXISTS is_default BOOLEAN NOT NULL DEFAULT FALSE")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS specialty TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS phone TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS institution TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_image TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS profile_links TEXT NOT NULL DEFAULT '[]'")
    conn.execute("ALTER TABLE teacher_groups ADD COLUMN IF NOT EXISTS group_image TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_group_members ADD COLUMN IF NOT EXISTS role TEXT NOT NULL DEFAULT 'member'")
    conn.execute("ALTER TABLE teacher_group_members ADD COLUMN IF NOT EXISTS auto_sync_events BOOLEAN NOT NULL DEFAULT TRUE")
    conn.execute("ALTER TABLE teacher_group_messages ADD COLUMN IF NOT EXISTS attachment_name TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_group_messages ADD COLUMN IF NOT EXISTS attachment_url TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_group_messages ADD COLUMN IF NOT EXISTS attachment_path TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_group_messages ADD COLUMN IF NOT EXISTS attachment_kind TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_group_messages ADD COLUMN IF NOT EXISTS attachment_mime TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_group_messages ADD COLUMN IF NOT EXISTS attachment_size INTEGER NOT NULL DEFAULT 0")
    conn.execute("ALTER TABLE teacher_posts ADD COLUMN IF NOT EXISTS image_url TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_posts ADD COLUMN IF NOT EXISTS image_path TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE teacher_posts ADD COLUMN IF NOT EXISTS image_mime TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE sessions ADD COLUMN IF NOT EXISTS ip_address TEXT NOT NULL DEFAULT ''")
    conn.execute("ALTER TABLE sessions ADD COLUMN IF NOT EXISTS remember_me BOOLEAN NOT NULL DEFAULT TRUE")
    conn.execute("CREATE INDEX IF NOT EXISTS sessions_ip_idx ON sessions (ip_address, expires_at DESC)")
    conn.execute("CREATE INDEX IF NOT EXISTS class_annual_plans_teacher_idx ON class_annual_plans (teacher_id, class_key, week_no)")
    conn.execute("UPDATE teacher_group_members gm SET role = 'admin' FROM teacher_groups g WHERE gm.group_id = g.id AND gm.teacher_id = g.owner_id AND gm.role <> 'admin'")
    conn.execute("CREATE UNIQUE INDEX IF NOT EXISTS users_username_ci_unique ON users (lower(username)) WHERE username IS NOT NULL AND username <> ''")

    perf_indexes = [
        "CREATE INDEX IF NOT EXISTS users_email_lower_idx ON users (lower(email))",
        "CREATE INDEX IF NOT EXISTS users_role_status_idx ON users (role, status)",
        "CREATE INDEX IF NOT EXISTS classes_teacher_idx ON classes (teacher_id, id DESC)",
        "CREATE INDEX IF NOT EXISTS students_teacher_idx ON students (teacher_id, name)",
        "CREATE INDEX IF NOT EXISTS weekly_program_rows_teacher_idx ON weekly_program_rows (teacher_id, sort_order, id)",
        "CREATE INDEX IF NOT EXISTS parent_meeting_notes_teacher_idx ON parent_meeting_notes (teacher_id, meeting_at DESC, id DESC)",
        "CREATE INDEX IF NOT EXISTS events_teacher_idx ON events (teacher_id, event_date)",
        "CREATE INDEX IF NOT EXISTS calendar_notes_teacher_idx ON calendar_notes (teacher_id)",
        "CREATE INDEX IF NOT EXISTS user_links_teacher_idx ON user_links (teacher_id)",
        "CREATE INDEX IF NOT EXISTS forum_replies_topic_idx ON forum_replies (topic_id, id)",
        "CREATE INDEX IF NOT EXISTS forum_topics_teacher_idx ON forum_topics (teacher_id)",
        "CREATE INDEX IF NOT EXISTS forum_topics_category_idx ON forum_topics (category, id DESC)",
        "CREATE INDEX IF NOT EXISTS direct_messages_recipient_idx ON direct_messages (recipient_id, id DESC)",
        "CREATE INDEX IF NOT EXISTS teacher_friendships_recipient_idx ON teacher_friendships (recipient_id, status)",
    ]
    for idx_stmt in perf_indexes:
        conn.execute(idx_stmt)

    token_migration = conn.execute(
        "INSERT INTO app_migrations (name, applied_at) VALUES (?, ?) ON CONFLICT (name) DO NOTHING RETURNING name",
        ("teacher-token-grant-1000", datetime.now().isoformat()),
    ).fetchone()
    if token_migration:
        conn.execute(
            "UPDATE users SET tokens_remaining = ?, tokens_monthly_limit = ?, token_reset_month = ? WHERE role = 'teacher'",
            (MONTHLY_TOKEN_GRANT, MONTHLY_TOKEN_GRANT, datetime.now().strftime("%Y-%m")),
        )

    _seed_forum_content(conn)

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
    conn.execute(
        "INSERT INTO app_migrations (name, applied_at) VALUES (?, ?) ON CONFLICT (name) DO NOTHING",
        (SCHEMA_VERSION, datetime.now().isoformat()),
    )
    conn.commit()


def init_db(seed_admin=True):
    conn = get_db()
    if not seed_admin:
        try:
            ready = conn.execute(
                "SELECT 1 FROM app_migrations WHERE name = ?",
                (SCHEMA_VERSION,),
            ).fetchone()
            if ready:
                conn.close()
                return
        except Exception:
            conn.rollback()

    # Vercel may start several function instances at once; serialize schema
    # changes so first-request DDL cannot deadlock with normal reads.
    schema_lock_id = 731904628551
    conn.execute("SELECT pg_advisory_lock(?)", (schema_lock_id,))
    try:
        if not seed_admin:
            try:
                ready = conn.execute(
                    "SELECT 1 FROM app_migrations WHERE name = ?",
                    (SCHEMA_VERSION,),
                ).fetchone()
                if ready:
                    return
            except Exception:
                conn.rollback()
        _apply_schema(conn, seed_admin=seed_admin)
    finally:
        try:
            conn.execute("SELECT pg_advisory_unlock(?)", (schema_lock_id,))
            conn.commit()
        except Exception:
            pass
        conn.close()


_TR_ASCII_MAP = str.maketrans("çğıİöşüÇĞÖŞÜI", "cgiiosuCGOSUI")
_MONTH_MAP = {
    "ocak": 1, "subat": 2, "mart": 3, "nisan": 4, "mayis": 5, "haziran": 6,
    "temmuz": 7, "agustos": 8, "eylul": 9, "ekim": 10, "kasim": 11, "aralik": 12,
}
_EVENT_KEYWORDS = (
    "toplanti", "etkinlik", "sinav", "proje", "gezi", "seminer", "toren",
    "yarisma", "zumre", "veli", "calistay", "sunum", "kutlama", "program",
    "son gun", "basvuru", "atolye", "bulusma", "randevu", "konferans", "deneme",
)


def _normalize_tr(text: str) -> str:
    return text.translate(_TR_ASCII_MAP).lower()


def extract_event_from_text(text: str, explicit_title: str = "", explicit_date: str = "", explicit_time: str = ""):
    """Extract ISO date, HH:MM time, title, and auto-sync flag from Turkish chat text."""
    clean_text = (text or "").strip()
    norm = _normalize_tr(clean_text)
    today = date.today()
    detected_date = ""

    if explicit_date:
        date.fromisoformat(explicit_date)
        detected_date = explicit_date
    else:
        iso_match = re.search(r"\b(\d{4})-(\d{2})-(\d{2})\b", norm)
        dmy_match = re.search(r"\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b", norm)
        tr_match = re.search(
            r"\b(\d{1,2})\s+(ocak|subat|mart|nisan|mayis|haziran|temmuz|agustos|eylul|ekim|kasim|aralik)(?:\s+(\d{4}))?\b",
            norm,
        )
        if iso_match:
            try:
                detected_date = date(int(iso_match.group(1)), int(iso_match.group(2)), int(iso_match.group(3))).isoformat()
            except ValueError:
                detected_date = ""
        elif dmy_match:
            try:
                detected_date = date(int(dmy_match.group(3)), int(dmy_match.group(2)), int(dmy_match.group(1))).isoformat()
            except ValueError:
                detected_date = ""
        elif tr_match:
            day_num = int(tr_match.group(1))
            month_num = _MONTH_MAP[tr_match.group(2)]
            year_num = int(tr_match.group(3)) if tr_match.group(3) else today.year
            try:
                candidate = date(year_num, month_num, day_num)
                if not tr_match.group(3) and (today - candidate).days > 14:
                    candidate = date(year_num + 1, month_num, day_num)
                detected_date = candidate.isoformat()
            except ValueError:
                detected_date = ""
        elif re.search(r"\byarin\b", norm):
            detected_date = (today + timedelta(days=1)).isoformat()
        elif re.search(r"\bbugun\b", norm):
            detected_date = today.isoformat()

    detected_time = ""
    if explicit_time:
        t_match = re.fullmatch(r"(\d{1,2}):(\d{2})", explicit_time.strip())
        if t_match and 0 <= int(t_match.group(1)) <= 23 and 0 <= int(t_match.group(2)) <= 59:
            detected_time = f"{int(t_match.group(1)):02d}:{int(t_match.group(2)):02d}"
    elif clean_text:
        t_match = re.search(r"(?:\bsaat\s*)(\d{1,2})(?:[:.](\d{2}))?\b|\b(\d{1,2})[:.](\d{2})\b", norm)
        if t_match:
            h = int(t_match.group(1) or t_match.group(3))
            m = int(t_match.group(2) or t_match.group(4) or 0)
            if 0 <= h <= 23 and 0 <= m <= 59:
                detected_time = f"{h:02d}:{m:02d}"

    title = (explicit_title or "").strip()[:160]
    if not title and detected_date:
        first_line = next((ln.strip() for ln in clean_text.splitlines() if ln.strip()), "")
        title = first_line[:120]

    has_keyword = any(kw in norm for kw in _EVENT_KEYWORDS)
    auto_sync = bool(detected_date and (explicit_date or has_keyword))
    return title, detected_date, detected_time, auto_sync


def _validate_image_data_url(image_data: str, max_len: int = 350_000) -> str:
    val = str(image_data or "").strip()
    if not val:
        return ""
    image_match = re.fullmatch(r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)", val)
    if not image_match or len(val) > max_len:
        raise ValueError("Görsel geçersiz veya çok büyük.")
    try:
        image_bytes = base64.b64decode(image_match.group(2), validate=True)
    except Exception:
        raise ValueError("Görsel çözümlenemedi.")
    mime = image_match.group(1)
    valid_sig = (
        (mime == "png" and image_bytes.startswith(b"\x89PNG\r\n\x1a\n"))
        or (mime == "jpeg" and image_bytes.startswith(b"\xff\xd8\xff"))
        or (mime == "webp" and image_bytes.startswith(b"RIFF") and image_bytes[8:12] == b"WEBP")
    )
    if not valid_sig:
        raise ValueError("Yalnızca geçerli PNG, JPEG veya WebP görselleri kabul edilir.")
    return val


GROUP_MAX_IMAGE_BYTES = 2 * 1024 * 1024
GROUP_MAX_FILE_BYTES = 3 * 1024 * 1024
GROUP_IMAGE_EXTS = {
    ".png": "image/png",
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".webp": "image/webp",
    ".gif": "image/gif",
}
GROUP_FILE_EXTS = {
    ".pdf": "application/pdf",
    ".doc": "application/msword",
    ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".xls": "application/vnd.ms-excel",
    ".xlsx": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".ppt": "application/vnd.ms-powerpoint",
    ".pptx": "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".txt": "text/plain",
    ".csv": "text/csv",
    ".zip": "application/zip",
}


def _github_storage_config():
    env_ci = {k.lower(): (v or "").strip() for k, v in os.environ.items()}
    token = (
        os.environ.get("GITHUB_TOKEN")
        or os.environ.get("github_token")
        or env_ci.get("github_token")
        or env_ci.get("github_pat")
        or env_ci.get("gh_token")
        or ""
    ).strip()
    repo = (
        os.environ.get("GITHUB_STORAGE_REPO")
        or env_ci.get("github_storage_repo")
        or env_ci.get("github_repo")
        or "halilsntrk55-beep/ogretmenajandasi"
    ).strip()
    branch = (
        os.environ.get("GITHUB_STORAGE_BRANCH")
        or env_ci.get("github_storage_branch")
        or env_ci.get("github_branch")
        or "group-media"
    ).strip()
    return token, repo, branch


def _github_api_request(method: str, url: str, token: str, payload=None, accept="application/vnd.github+json"):
    body = json.dumps(payload).encode("utf-8") if payload is not None else None
    headers = {
        "Accept": accept,
        "User-Agent": "ogretmen-ajandasi-media",
        "X-GitHub-Api-Version": "2022-11-28",
    }
    if token:
        headers["Authorization"] = f"Bearer {token}"
    if body is not None:
        headers["Content-Type"] = "application/json"
    req = Request(url, data=body, headers=headers, method=method)
    with urlopen(req, timeout=20) as resp:
        return resp.read()


def _ensure_github_branch(repo: str, branch: str, token: str):
    if not token or not repo or not branch:
        return
    ref_url = f"https://api.github.com/repos/{repo}/git/ref/heads/{url_quote(branch, safe='')}"
    try:
        _github_api_request("GET", ref_url, token)
        return
    except HTTPError as err:
        if err.code != 404:
            raise
    base_sha = ""
    candidate_branches = []
    try:
        repo_meta = json.loads(_github_api_request("GET", f"https://api.github.com/repos/{repo}", token).decode("utf-8"))
        if repo_meta.get("default_branch"):
            candidate_branches.append(repo_meta["default_branch"])
    except HTTPError:
        pass
    for fallback_branch in ("main", "master"):
        if fallback_branch not in candidate_branches:
            candidate_branches.append(fallback_branch)
    for default_branch in candidate_branches:
        try:
            raw = _github_api_request(
                "GET",
                f"https://api.github.com/repos/{repo}/git/ref/heads/{url_quote(default_branch, safe='')}",
                token,
            )
            base_sha = json.loads(raw.decode("utf-8")).get("object", {}).get("sha", "")
            if base_sha:
                break
        except HTTPError:
            continue
    if not base_sha:
        raise RuntimeError("GitHub deposunda temel dal (main/master) bulunamadı.")
    _github_api_request(
        "POST",
        f"https://api.github.com/repos/{repo}/git/refs",
        token,
        payload={"ref": f"refs/heads/{branch}", "sha": base_sha},
    )


def _upload_bytes_to_github(repo_path: str, file_bytes: bytes, commit_message: str) -> str:
    token, repo, branch = _github_storage_config()
    if not token:
        raise RuntimeError(
            "Dosya ve resim yüklemek için GitHub bağlantısı (GITHUB_TOKEN) yapılandırılmalıdır; dosyalar veritabanında değil GitHub üzerinde saklanır."
        )
    contents_url = f"https://api.github.com/repos/{repo}/contents/{url_quote(repo_path, safe='/')}"
    put_body = {
        "message": commit_message,
        "content": base64.b64encode(file_bytes).decode("ascii"),
        "branch": branch,
    }
    try:
        resp_raw = _github_api_request("PUT", contents_url, token, payload=put_body)
    except HTTPError as err:
        if err.code in (404, 422):
            _ensure_github_branch(repo, branch, token)
            resp_raw = _github_api_request("PUT", contents_url, token, payload=put_body)
        else:
            err_detail = ""
            try:
                err_detail = json.loads(err.read().decode("utf-8")).get("message") or ""
            except Exception:
                pass
            if err.code in (401, 403):
                raise RuntimeError(f"GitHub yetkilendirme hatası (HTTP {err.code}){f': {err_detail}' if err_detail else '. GITHUB_TOKEN yetkisini (Contents: Read & write) kontrol edin.'}")
            raise RuntimeError(f"GitHub dosya yüklemesi başarısız oldu (HTTP {err.code}){f': {err_detail}' if err_detail else '.'}")
    resp_json = json.loads(resp_raw.decode("utf-8"))
    return (resp_json.get("content") or {}).get("download_url") or f"https://raw.githubusercontent.com/{repo}/{branch}/{repo_path}"


def _fetch_github_bytes(att_path: str, att_url: str):
    token, repo, branch = _github_storage_config()
    file_bytes = None
    if att_path and token:
        try:
            raw_api_url = f"https://api.github.com/repos/{repo}/contents/{url_quote(att_path, safe='/')}?ref={url_quote(branch, safe='')}"
            file_bytes = _github_api_request("GET", raw_api_url, token, accept="application/vnd.github.raw")
        except HTTPError:
            file_bytes = None
    if file_bytes is None and att_url and att_url.startswith("https://"):
        try:
            req = Request(att_url, headers={"User-Agent": "ogretmen-ajandasi-media"})
            with urlopen(req, timeout=20) as resp:
                file_bytes = resp.read()
        except Exception:
            file_bytes = None
    return file_bytes


def _upload_post_image_to_github(user_id: int, image_data_url: str):
    validated = _validate_image_data_url(image_data_url, max_len=680_000)
    if not validated:
        return "", "", ""
    m = re.fullmatch(r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)", validated)
    subtype = m.group(1)
    file_bytes = base64.b64decode(m.group(2), validate=True)
    ext = ".jpg" if subtype == "jpeg" else f".{subtype}"
    mime = f"image/{subtype}"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    repo_path = f"feed-uploads/user-{int(user_id)}/{stamp}_{int(user_id)}_{secrets.token_hex(4)}{ext}"
    download_url = _upload_bytes_to_github(repo_path, file_bytes, f"Feed post image by user {int(user_id)}")
    return mime, repo_path, download_url


def _upload_group_attachment_to_github(group_id: int, user_id: int, attachment: dict):
    token, _, _ = _github_storage_config()
    if not token:
        raise RuntimeError(
            "Dosya ve resim yüklemek için GitHub bağlantısı (GITHUB_TOKEN) yapılandırılmalıdır; dosyalar veritabanında değil GitHub üzerinde saklanır."
        )
    if not isinstance(attachment, dict):
        raise ValueError("Ek dosya verisi geçersiz.")
    raw_name = os.path.basename(str(attachment.get("name") or "").strip())
    if not raw_name:
        raise ValueError("Dosya adı gerekli.")
    stem, ext = os.path.splitext(raw_name)
    ext_lower = ext.lower()
    if ext_lower in GROUP_IMAGE_EXTS:
        kind = "image"
        max_bytes = GROUP_MAX_IMAGE_BYTES
        mime = GROUP_IMAGE_EXTS[ext_lower]
    elif ext_lower in GROUP_FILE_EXTS:
        kind = "file"
        max_bytes = GROUP_MAX_FILE_BYTES
        mime = GROUP_FILE_EXTS[ext_lower]
    else:
        raise ValueError("Desteklenen türler: PNG, JPG, WebP, GIF, PDF, Word, Excel, PowerPoint, TXT, CSV, ZIP.")

    b64_payload = str(attachment.get("data_base64") or "").strip()
    if b64_payload.startswith("data:") and "," in b64_payload:
        b64_payload = b64_payload.split(",", 1)[1]
    if not b64_payload or len(b64_payload) > 4_400_000:
        raise ValueError(f"Dosya boyutu sınırı aşıyor (Resim en fazla 2 MB, dosya en fazla 3 MB).")
    try:
        file_bytes = base64.b64decode(b64_payload, validate=True)
    except Exception:
        raise ValueError("Dosya içeriği çözümlenemedi.")
    size_bytes = len(file_bytes)
    if size_bytes == 0 or size_bytes > max_bytes:
        limit_mb = max_bytes // (1024 * 1024)
        raise ValueError(f"{'Resim' if kind == 'image' else 'Dosya'} boyutu en fazla {limit_mb} MB olabilir.")

    if kind == "image":
        valid_sig = (
            (ext_lower == ".png" and file_bytes.startswith(b"\x89PNG\r\n\x1a\n"))
            or (ext_lower in (".jpg", ".jpeg") and file_bytes.startswith(b"\xff\xd8\xff"))
            or (ext_lower == ".webp" and file_bytes.startswith(b"RIFF") and file_bytes[8:12] == b"WEBP")
            or (ext_lower == ".gif" and (file_bytes.startswith(b"GIF87a") or file_bytes.startswith(b"GIF89a")))
        )
        if not valid_sig:
            raise ValueError("Görsel dosya içeriği uzantıyla uyuşmuyor.")
    elif ext_lower == ".pdf" and not file_bytes.startswith(b"%PDF-"):
        raise ValueError("Geçerli bir PDF dosyası seçin.")
    elif ext_lower in (".docx", ".xlsx", ".pptx", ".zip") and not file_bytes.startswith((b"PK\x03\x04", b"PK\x05\x06")):
        raise ValueError("Dosya içeriği seçilen belge/arşiv biçimiyle uyuşmuyor.")

    safe_stem = re.sub(r"[^A-Za-z0-9_-]+", "-", stem).strip("-")[:48] or "dosya"
    safe_display_name = raw_name[:120]
    storage_name = f"{safe_stem}{ext_lower}"
    stamp = datetime.now().strftime("%Y%m%d_%H%M%S")
    repo_path = f"group-uploads/group-{int(group_id)}/{stamp}_{int(user_id)}_{secrets.token_hex(4)}_{storage_name}"
    download_url = _upload_bytes_to_github(repo_path, file_bytes, f"Group {int(group_id)} {kind}: {storage_name}")
    return kind, safe_display_name, mime, size_bytes, repo_path, download_url


def _display_url_label(url: str) -> str:
    parsed = urlparse(url)
    host = (parsed.netloc or "").lower()
    if host.startswith("www."):
        host = host[4:]
    path = (parsed.path or "").rstrip("/")
    display = f"{host}{path}" if host else url
    return (display or url)[:80]


def _parse_profile_links(raw_links) -> list:
    if isinstance(raw_links, list):
        items = raw_links
    else:
        try:
            items = json.loads(raw_links or "[]")
        except Exception:
            return []
    if not isinstance(items, list):
        return []
    out = []
    for entry in items[:8]:
        url = str(entry if isinstance(entry, str) else (entry.get("url") if isinstance(entry, dict) else "") or "").strip()[:300]
        if url and not re.match(r"^https?://", url, re.I):
            url = f"https://{url}"
        if url and re.match(r"^https?://[^\s]+$", url, re.I):
            out.append({"label": _display_url_label(url), "url": url})
    return out


def _clean_profile_links_input(raw_links):
    if raw_links is None:
        return [], None
    if isinstance(raw_links, str):
        try:
            raw_links = json.loads(raw_links or "[]")
        except Exception:
            return None, "Profil bağlantıları biçimi geçersiz."
    if not isinstance(raw_links, list):
        return None, "Profil bağlantıları liste olmalıdır."
    if len(raw_links) > 8:
        return None, "En fazla 8 profil bağlantısı ekleyebilirsiniz."
    cleaned = []
    for entry in raw_links:
        url = str(entry if isinstance(entry, str) else (entry.get("url") if isinstance(entry, dict) else "") or "").strip()
        if not url:
            continue
        if not re.match(r"^https?://", url, re.I):
            if ":" in url.split("/", 1)[0]:
                return None, "Bağlantı adresi yalnızca http:// veya https:// ile başlamalıdır."
            url = f"https://{url}"
        if len(url) > 300 or not re.fullmatch(r"https?://[^\s]+\.[^\s]+", url, re.I):
            return None, "Geçerli bir web bağlantısı girin (ör. https://meb.gov.tr)."
        cleaned.append({"label": _display_url_label(url), "url": url})
    return cleaned, None


def _get_group_membership(conn, group_id: int, user_id: int):
    return conn.execute(
        """SELECT g.id, g.name, g.description, g.owner_id,
                  CASE WHEN length(COALESCE(g.group_image, '')) <= 350000 THEN COALESCE(g.group_image, '') ELSE '' END AS group_image,
                  (g.owner_id = ?) AS is_owner,
                  (g.owner_id = ? OR COALESCE(m.role, 'member') = 'admin') AS is_admin,
                  COALESCE(m.role, 'member') AS member_role,
                  COALESCE(m.auto_sync_events, TRUE) AS auto_sync_events
           FROM teacher_groups g
           JOIN teacher_group_members m ON m.group_id = g.id AND m.teacher_id = ?
           WHERE g.id = ?""",
        (user_id, user_id, user_id, group_id),
    ).fetchone()


def _sync_group_message_to_events(conn, msg_id, group_name, title, event_date, event_time, description, teacher_ids, now_iso):
    if not event_date or not title or not teacher_ids:
        return 0
    source_key = f"group-msg:{msg_id}"
    subtitle = f"Grup: {group_name}"[:120]
    inserted = 0
    for tid in teacher_ids:
        res = conn.execute(
            """INSERT INTO events (teacher_id, class_id, title, subtitle, description, event_date, event_time, website_url, source_agenda_key, created_at)
               VALUES (?, NULL, ?, ?, ?, ?, ?, '', ?, ?)
               ON CONFLICT (teacher_id, source_agenda_key) WHERE source_agenda_key IS NOT NULL DO NOTHING""",
            (tid, title[:160], subtitle, description[:1000], event_date, event_time, source_key, now_iso),
        )
        inserted += res.rowcount or 0
    return inserted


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


def generate_quick_analysis(topic):
    normalized = topic.casefold()
    if any(word in normalized for word in ("matematik", "kesir", "sayı", "işlem", "geometri")):
        suggestions = [
            "Konuyu kısa bir günlük yaşam örneğiyle başlatın ve öğrencilerden tahmin alın.",
            "Öğrencileri küçük gruplara ayırıp farklı zorlukta 2-3 uygulama sorusu verin.",
            "Ders sonunda bir çıkış sorusuyla kimlerin ek desteğe ihtiyacı olduğunu belirleyin.",
        ]
    elif any(word in normalized for word in ("türkçe", "okuma", "okuduğunu", "yazma", "kelime")):
        suggestions = [
            "Kısa ve seviyeye uygun bir metin seçip okuma öncesinde merak uyandıran bir soru sorun.",
            "İkili çalışmada öğrencilerden ana fikri ve metinden bir kanıtı paylaşmalarını isteyin.",
            "Ders sonunda öğrencilere öğrendiklerini bir cümleyle yazdırıp hızlıca gözden geçirin.",
        ]
    elif any(word in normalized for word in ("fen", "bilim", "deney", "doğa", "çevre")):
        suggestions = [
            "Derse gözlem veya günlük hayattan bir problemle başlayıp öğrencilerden tahmin alın.",
            "Güvenli ve basit bir etkinlikte gruplara gözlemci, yazıcı ve sunucu rolleri verin.",
            "Tahminlerle gözlemleri karşılaştırıp öğrencilerden bir sonuç cümlesi kurmalarını isteyin.",
        ]
    elif any(word in normalized for word in ("katılım", "motivasyon", "dikkat", "davranış", "sınıf yönetimi")):
        suggestions = [
            "Ders hedefini görünür ve kısa tutup başlangıçta iki etkinlik seçeneği sunun.",
            "Çalışmayı 8-10 dakikalık parçalara bölerek her bölümde kısa bir kontrol yapın.",
            "Katılımı somut geri bildirimle destekleyin ve bir sonraki adımı öğrenciyle birlikte belirleyin.",
        ]
    else:
        suggestions = [
            "Hedefi ders başında öğrencilerle paylaşın ve konuyu bildikleri bir örnekle ilişkilendirin.",
            "Kısa anlatımın ardından ikili ya da küçük grup uygulaması yaptırın.",
            "Ders sonunda tek soruluk bir değerlendirmeyle sonraki dersin tekrar ihtiyacını belirleyin.",
        ]

    return "\n".join([
        f"Konu: {topic[:240]}",
        "",
        "Hızlı öğretmen önerisi",
        *(f"{index}. {suggestion}" for index, suggestion in enumerate(suggestions, 1)),
    ])


def generate_teacher_material(kind, grade, topic, duration):
    minutes = int(duration)
    api_key = os.environ.get("GEMINI_API_KEY") or os.environ.get("Gemini_API_Key")
    if api_key:
        material_names = {"lesson_plan": "ders planı", "rubric": "değerlendirme rubriği", "quiz": "5 soruluk mini quiz"}
        prompt = (
            "Türkçe, kısa ve sınıfta uygulanabilir bir öğretmen içeriği hazırla. "
            f"Tür: {material_names.get(kind, 'ders içeriği')}. Sınıf düzeyi: {grade}. "
            f"Konu/kazanım: {topic}. Süre: {minutes} dakika. "
            "Öğrenci veya veli kişisel bilgisi kullanma. Quiz ise tam 5 soru ve kısa cevap anahtarı ver. "
            "Ders planı ise süreleri toplam ders süresine uydur. Sadece içeriği döndür."
        )
        request = Request(
            "https://generativelanguage.googleapis.com/v1beta/models/gemini-3.8-flash:generateContent",
            data=json.dumps({"contents": [{"parts": [{"text": prompt}]}], "generationConfig": {"temperature": 0.3, "maxOutputTokens": 1400}}).encode("utf-8"),
            headers={"Content-Type": "application/json", "x-goog-api-key": api_key},
            method="POST",
        )
        try:
            with urlopen(request, timeout=5) as response:
                generated = json.loads(response.read().decode("utf-8"))
            text_parts = generated.get("candidates", [{}])[0].get("content", {}).get("parts", [])
            material = "\n".join(part.get("text", "") for part in text_parts).strip()
            if material:
                return material[:12000]
        except Exception:
            pass
    start = max(4, round(minutes * 0.15))
    teach = round(minutes * 0.4)
    practice = round(minutes * 0.3)
    assess = max(3, minutes - start - teach - practice)
    if kind == "lesson_plan":
        return f"DERS PLANI · {grade}\nKonu: {topic}\nSüre: {minutes} dakika\n\nÖğrenme hedefi\nÖğrenci, {topic} konusundaki temel kavramı açıklar ve öğrendiğini bir örnekte kullanır.\n\nDers akışı\n1. Başlangıç ({start} dk): Ön bilgiyi ortaya çıkaran kısa bir soru ve günlük yaşam bağlantısı.\n2. Keşfet ve anlat ({teach} dk): Konuyu örneklerle açıklayın; öğrencilerden tahmin ve gerekçe alın.\n3. Uygulama ({practice} dk): İkili/grup çalışmasında farklı zorlukta görevler verin.\n4. Değerlendirme ({assess} dk): Bir çıkış bileti veya kısa sözlü soruyla hedefi kontrol edin.\n\nFarklılaştırma\nEk desteğe ihtiyaç duyanlara adım adım örnek; hızlı ilerleyenlere yeni bir durum tasarlama görevi verin.\n\nGerekli materyaller\nTahta, konuya uygun örnekler ve kısa çalışma kâğıdı."
    if kind == "rubric":
        return f"KISA DEĞERLENDİRME RUBRİĞİ · {grade}\nKonu: {topic}\n\nHer ölçütü 0–2 puanlayın (toplam 10 puan).\n\n1. Kavramı anlama\n2: Temel kavramı doğru açıklar · 1: Kısmen açıklar · 0: Açıklayamaz\n\n2. Yöntemi kullanma\n2: Uygun yöntemi bağımsız uygular · 1: Hatırlatmayla uygular · 0: Uygulayamaz\n\n3. Sonuç ve gerekçe\n2: Sonucunu kanıtla/gerekçeyle destekler · 1: Gerekçesi eksik · 0: Gerekçe sunmaz\n\n4. Çalışma sürecine katılım\n2: Etkin katılır · 1: Ara sıra katılır · 0: Katılım göstermez\n\n5. Çalışmayı tamamlama\n2: Eksiksiz ve zamanında · 1: Kısmen tamamlar · 0: Tamamlamaz\n\nNot: Ölçütleri etkinliğin kazanımına göre düzenleyin."
    return f"5 SORULUK MİNİ QUIZ · {grade}\nKonu: {topic}\n\n1. {topic} konusunun temel kavramını kendi cümlelerinle açıkla.\n2. Konuyla ilgili verilen bir örnekte hangi kuralın/kavramın kullanıldığını belirle ve nedenini yaz.\n3. {topic} bilgisini günlük yaşamdan yeni bir duruma uygula.\n4. İki farklı çözüm veya örneği karşılaştır; benzerlik ve farklarını belirt.\n5. Konuyu öğrendiğini gösterecek özgün bir örnek ya da kısa soru oluştur ve çöz.\n\nÖğretmen notu: Sınıf düzeyine ve işlenen kazanıma göre soru köklerini somutlaştırıp cevap anahtarını ders öncesinde gözden geçirin."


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

    def get_client_ip(self):
        xff = (self.headers.get("X-Forwarded-For") or "").strip()
        if xff:
            first_ip = xff.split(",")[0].strip()
            if first_ip:
                return first_ip
        xri = (self.headers.get("X-Real-IP") or "").strip()
        if xri:
            return xri
        return self.client_address[0]

    def check_rate_limit(self):
        if not urlparse(self.path).path.startswith("/api/"):
            return True
        ip = self.get_client_ip()
        now = time.monotonic()
        ip_hash = hashlib.sha256(ip.encode("utf-8")).hexdigest()
        with _MEM_RATE_LOCK:
            if len(_MEM_RATE_LIMITS) > 2000:
                expired = [k for k, (start, _) in _MEM_RATE_LIMITS.items() if now - start >= 60]
                for k in expired:
                    del _MEM_RATE_LIMITS[k]
            win_start, count = _MEM_RATE_LIMITS.get(ip_hash, (now, 0))
            if now - win_start >= 60:
                win_start, count = now, 1
            else:
                count += 1
            _MEM_RATE_LIMITS[ip_hash] = (win_start, count)
        if count > 120:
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
        current_ip = self.get_client_ip()
        conn = get_db()
        try:
            row = conn.execute("SELECT * FROM sessions WHERE token = ?", (token,)).fetchone()
            if not row:
                return None
            now = time.time()
            row_ip = (row.get("ip_address") or "").strip()
            is_remembered = bool(row.get("remember_me", True))
            same_ip = bool(current_ip and row_ip and row_ip == current_ip)
            ttl = REMEMBER_SESSION_TIMEOUT_SEC if (is_remembered or same_ip) else SESSION_TIMEOUT_SEC
            if now > row["expires_at"] and not same_ip:
                conn.execute("DELETE FROM sessions WHERE token = ?", (token,))
                conn.commit()
                return None
            # Refresh sliding expiration at most every 2 minutes to avoid
            # row-lock contention across parallel API reads.
            if row["expires_at"] - now < ttl - 120 or (current_ip and row_ip != current_ip):
                new_exp = now + ttl
                conn.execute(
                    "UPDATE sessions SET expires_at = ?, ip_address = ? WHERE token = ?",
                    (new_exp, current_ip or row_ip, token),
                )
                conn.commit()
            return dict(row)
        finally:
            conn.close()

    def verify_csrf(self, sess):
        csrf = self.headers.get("X-CSRF-Token", "")
        return csrf and csrf == sess.get("csrf_token")

    def do_GET(self):
        if not self.check_rate_limit():
            return
        parsed = urlparse(self.path)
        path = parsed.path

        if path == "/api/calendar-reminder":
            cron_secret = os.environ.get("CRON_SECRET", "").strip()
            if cron_secret:
                auth_header = self.headers.get("Authorization", "")
                if auth_header != f"Bearer {cron_secret}":
                    return self.send_json(401, {"error": "Yetkisiz cron isteği."})
            tr_now = datetime.fromtimestamp(time.time() + 3 * 3600)
            today_str = tr_now.strftime("%Y-%m-%d")
            tomorrow_str = (tr_now + timedelta(days=1)).strftime("%Y-%m-%d")
            conn = get_db()
            try:
                ev_rows = conn.execute(
                    """SELECT u.email, u.name, e.title, e.description, e.event_date, e.event_time
                       FROM events e
                       JOIN users u ON u.id = e.teacher_id
                       WHERE e.event_date IN (?, ?) AND u.email LIKE '%@%'
                       ORDER BY e.event_date, e.event_time""",
                    (today_str, tomorrow_str),
                ).fetchall()
                note_rows = conn.execute(
                    """SELECT u.email, u.name, n.title, n.content, n.note_date
                       FROM calendar_notes n
                       JOIN users u ON u.id = n.teacher_id
                       WHERE n.note_date IN (?, ?) AND u.email LIKE '%@%'
                       ORDER BY n.note_date""",
                    (today_str, tomorrow_str),
                ).fetchall()
                agenda_rows = conn.execute(
                    """SELECT u.email, u.name, a.events_json
                       FROM teacher_agendas a
                       JOIN users u ON u.id = a.teacher_id
                       WHERE u.email LIKE '%@%'"""
                ).fetchall()
            finally:
                conn.close()

            by_user = {}
            for r in ev_rows:
                entry = by_user.setdefault(r["email"], {"name": r["name"] or "Öğretmen", "items": []})
                t_part = f" {r['event_time']}" if r["event_time"] else ""
                desc = f" — {r['description']}" if r["description"] else ""
                entry["items"].append(f"• [{r['event_date']}{t_part}] {r['title']}{desc}")
            for r in note_rows:
                entry = by_user.setdefault(r["email"], {"name": r["name"] or "Öğretmen", "items": []})
                content = f" — {r['content']}" if r["content"] else ""
                entry["items"].append(f"• [{r['note_date']} Not] {r['title']}{content}")
            for r in agenda_rows:
                try:
                    agenda_events = json.loads(r["events_json"] or "[]")
                except (TypeError, json.JSONDecodeError):
                    continue
                for item in agenda_events if isinstance(agenda_events, list) else []:
                    if not isinstance(item, dict) or item.get("done") or item.get("archived") or item.get("historical"):
                        continue
                    due_date = str(item.get("end") or item.get("date") or "")[:10]
                    if not due_date:
                        continue
                    entry = by_user.setdefault(r["email"], {"name": r["name"] or "Öğretmen", "items": []})
                    title = item.get("name") or "Ajanda görevi"
                    entry["items"].append(f"• {title} — Son tarih: {due_date}")

            sent = 0
            failed = 0
            for email_addr, info in by_user.items():
                body = (
                    f"Merhaba {info['name']},\n\n"
                    f"Öğretmen Ajandası takviminizdeki kayıtlar ve son tarihleri:\n\n"
                    + "\n".join(info["items"])
                    + "\n\nİyi çalışmalar dileriz.\nhttps://www.mebajanda.com/"
                )
                try:
                    send_email(email_addr, "Öğretmen Ajandası — Günlük Takvim Hatırlatması", body)
                    sent += 1
                except Exception:
                    failed += 1
            return self.send_json(200, {"sent": sent, "failed": failed, "dates": [today_str, tomorrow_str]})

        if path == "/api/captcha":
            a = secrets.randbelow(9) + 1
            b = secrets.randbelow(9) + 1
            cid = secrets.token_hex(12)
            expires_at = time.time() + 300
            answer_hash = hashlib.sha256(f"{cid}:{a + b}".encode("utf-8")).hexdigest()
            conn = get_db()
            conn.execute("DELETE FROM login_captchas WHERE expires_at <= ?", (time.time(),))
            conn.execute(
                "INSERT INTO login_captchas (challenge_id, answer_hash, expires_at) VALUES (?, ?, ?)",
                (cid, answer_hash, expires_at),
            )
            conn.commit()
            conn.close()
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
                "username": user["username"],
                "specialty": user["specialty"],
                "phone": user["phone"],
                "institution": user["institution"],
                "profile_image": user["profile_image"],
                "bio": user.get("bio") or "",
                "profile_links": _parse_profile_links(user.get("profile_links")),
                "role": user["role"],
                "status": user["status"],
                "tokens_remaining": tokens_rem,
                "tokens_monthly_limit": user["tokens_monthly_limit"],
                "ai_used_today": ai_used,
                "ai_daily_limit": user["ai_daily_limit"],
                "csrf_token": sess["csrf_token"],
            })

        if path == "/api/contacts":
            sess = self.get_session()
            if not sess or sess["role"] not in ("teacher", "moderator", "admin"):
                return self.send_json(401, {"error": "İletişim listesini görmek için giriş yapın."})
            conn = get_db()
            rows = conn.execute(
                """SELECT CASE WHEN role = 'admin' THEN 'Halil ŞENTÜRK' ELSE name END AS name,
                          email,
                          CASE role WHEN 'admin' THEN 'Site Yöneticisi'
                                    WHEN 'moderator' THEN 'Moderatör'
                                    ELSE 'Öğretmen' END AS role_label
                   FROM users
                   WHERE (
                          role IN ('admin', 'moderator')
                          OR (role = 'teacher' AND status IN ('approved', 'pending'))
                         )
                     AND lower(trim(COALESCE(email, ''))) NOT IN (
                          'halil',
                          'admin@gmail.com',
                          'admin@admin',
                          'admin@admin.com',
                          'admin@ogretmenajandasi.local'
                     )
                   ORDER BY CASE role WHEN 'admin' THEN 0 WHEN 'moderator' THEN 1 ELSE 2 END,
                            lower(name), id"""
            ).fetchall()
            conn.close()
            contacts = []
            for row in rows:
                item = dict(row)
                if (item.get("email") or "").strip().lower() == "halilsntrk55@gmail.com":
                    item["website"] = "https://www.halilsenturk.com"
                    item["website_label"] = "www.halilsenturk.com"
                contacts.append(item)
            return self.send_json(200, {"contacts": contacts})

        if path == "/api/classes":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            conn = get_db()
            classes = [dict(r) for r in conn.execute("SELECT * FROM classes WHERE teacher_id = ? ORDER BY id DESC", (sess["user_id"],)).fetchall()]
            students = [dict(r) for r in conn.execute("SELECT * FROM students WHERE teacher_id = ? ORDER BY name ASC", (sess["user_id"],)).fetchall()]
            conn.close()
            return self.send_json(200, {"classes": classes, "students": students})

        if path == "/api/class-plans":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            conn = get_db()
            plans = [dict(r) for r in conn.execute(
                "SELECT * FROM class_annual_plans WHERE teacher_id = ? ORDER BY class_name ASC, week_no ASC, id ASC",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"plans": plans})

        if path == "/api/class-tracking":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            qs = parse_qs(parsed.query)
            class_id = (qs.get("class_id", [""])[0] or "").strip()
            tracking_date = (qs.get("date", [""])[0] or "").strip()
            try:
                class_id = int(class_id)
                date.fromisoformat(tracking_date)
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Sınıf ve geçerli tarih seçin."})
            conn = get_db()
            class_row = conn.execute("SELECT id FROM classes WHERE id = ? AND teacher_id = ?", (class_id, sess["user_id"])).fetchone()
            if not class_row:
                conn.close()
                return self.send_json(404, {"error": "Sınıf bulunamadı."})
            compact = qs.get("compact", [""])[0] == "1"
            history_only = qs.get("history", [""])[0] == "1"
            if history_only:
                history_rows = [dict(r) for r in conn.execute(
                    """SELECT a.attendance_date, a.status, s.name AS student_name
                       FROM attendance_records a JOIN students s ON s.id = a.student_id
                       WHERE a.teacher_id = ? AND s.teacher_id = ? AND s.class_id = ?
                       ORDER BY a.attendance_date DESC, s.name LIMIT 300""",
                    (sess["user_id"], sess["user_id"], class_id),
                ).fetchall()]
                conn.close()
                return self.send_json(200, {"attendance_history": history_rows})
            students = [dict(r) for r in conn.execute("SELECT id, name FROM students WHERE class_id = ? AND teacher_id = ? ORDER BY name", (class_id, sess["user_id"])).fetchall()]
            attendance_rows = conn.execute("SELECT student_id, status FROM attendance_records WHERE teacher_id = ? AND attendance_date = ? AND student_id IN (SELECT id FROM students WHERE class_id = ? AND teacher_id = ?)", (sess["user_id"], tracking_date, class_id, sess["user_id"])).fetchall()
            attendance = {str(r["student_id"]): r["status"] for r in attendance_rows}
            if compact:
                conn.close()
                return self.send_json(200, {"students": students, "attendance": attendance, "attendance_history": [], "homework": [], "homework_checks": {}})
            history_rows = [dict(r) for r in conn.execute(
                """SELECT a.attendance_date, a.status, s.name AS student_name
                   FROM attendance_records a JOIN students s ON s.id = a.student_id
                   WHERE a.teacher_id = ? AND s.teacher_id = ? AND s.class_id = ?
                   ORDER BY a.attendance_date DESC, s.name LIMIT 300""",
                (sess["user_id"], sess["user_id"], class_id),
            ).fetchall()]
            assignment_rows = [dict(r) for r in conn.execute("SELECT id, title, due_date FROM homework_assignments WHERE teacher_id = ? AND class_id = ? ORDER BY due_date DESC, id DESC LIMIT 50", (sess["user_id"], class_id)).fetchall()]
            check_rows = conn.execute("SELECT assignment_id, student_id, completed FROM homework_checks WHERE teacher_id = ? AND student_id IN (SELECT id FROM students WHERE class_id = ? AND teacher_id = ?)", (sess["user_id"], class_id, sess["user_id"])).fetchall()
            checks = {f"{r['assignment_id']}-{r['student_id']}": bool(r["completed"]) for r in check_rows}
            conn.close()
            return self.send_json(200, {"students": students, "attendance": attendance, "attendance_history": history_rows, "homework": assignment_rows, "homework_checks": checks})

        if path == "/api/attendance-report":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            rows = [dict(row) for row in conn.execute(
                """SELECT c.id AS class_id, c.name AS class_name, c.grade AS class_grade,
                          s.id AS student_id, s.name AS student_name,
                          COUNT(a.id) FILTER (WHERE a.status = 'present') AS present_days,
                          COUNT(a.id) FILTER (WHERE a.status = 'absent') AS absent_days,
                          COUNT(a.id) FILTER (WHERE a.status = 'excused') AS excused_days
                   FROM classes c
                   JOIN students s ON s.class_id = c.id AND s.teacher_id = c.teacher_id
                   LEFT JOIN attendance_records a ON a.student_id = s.id AND a.teacher_id = s.teacher_id
                   WHERE c.teacher_id = ?
                   GROUP BY c.id, c.name, c.grade, s.id, s.name
                   ORDER BY c.name, s.name""",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"rows": rows})

        if path == "/api/schedule":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            entries = [dict(r) for r in conn.execute(
                "SELECT weekday, period, entry_type, details FROM weekly_schedule WHERE teacher_id = ? ORDER BY weekday, period",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"entries": entries})

        if path == "/api/weekly-program":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            has_program = conn.execute(
                "SELECT id FROM weekly_program_rows WHERE teacher_id = ? LIMIT 1",
                (sess["user_id"],),
            ).fetchone()
            has_settings = conn.execute(
                "SELECT teacher_id FROM weekly_program_settings WHERE teacher_id = ?",
                (sess["user_id"],),
            ).fetchone()
            if not has_program and not has_settings:
                legacy_rows = conn.execute(
                    "SELECT weekday, period, entry_type, details FROM weekly_schedule WHERE teacher_id = ? AND (details <> '' OR entry_type <> 'lesson') ORDER BY weekday, period",
                    (sess["user_id"],),
                ).fetchall()
                day_names = ("Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma")
                for order, row in enumerate(legacy_rows):
                    details = row["details"] or ""
                    entry_type = row["entry_type"]
                    program_name = details if entry_type == "lesson" else ("Nöbet" if entry_type == "duty" else "Boş")
                    lesson_times = f"{row['period']}. ders" if entry_type == "lesson" else ""
                    conn.execute(
                        """INSERT INTO weekly_program_rows
                           (teacher_id, weekday, program_name, lesson_times, weekly_hours, sort_order, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?)""",
                        (sess["user_id"], day_names[row["weekday"]], program_name, lesson_times, 1 if details and entry_type == "lesson" else 0, order, datetime.now().isoformat()),
                    )
                conn.execute(
                    "INSERT INTO weekly_program_settings (teacher_id, academic_year, updated_at) VALUES (?, ?, ?) ON CONFLICT (teacher_id) DO NOTHING",
                    (sess["user_id"], "2026–2027", datetime.now().isoformat()),
                )
                conn.commit()
            rows = [dict(row) for row in conn.execute(
                """SELECT weekday, group_name, program_name, lesson_times, weekly_hours,
                          annual_plan_hours, lesson_days, status
                   FROM weekly_program_rows WHERE teacher_id = ? ORDER BY sort_order, id""",
                (sess["user_id"],),
            ).fetchall()]
            settings = conn.execute(
                "SELECT academic_year FROM weekly_program_settings WHERE teacher_id = ?",
                (sess["user_id"],),
            ).fetchone()
            profile = conn.execute(
                "SELECT name, specialty, institution FROM users WHERE id = ?",
                (sess["user_id"],),
            ).fetchone()
            conn.close()
            return self.send_json(200, {
                "academic_year": settings["academic_year"] if settings else "2026–2027",
                "profile": dict(profile) if profile else {},
                "rows": rows,
            })

        if path == "/api/parent-meetings":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            try:
                cipher = get_parent_notes_cipher()
            except (ValueError, ImportError):
                return self.send_json(503, {"error": "Şifreli veli notları henüz yapılandırılmadı. Yönetici PARENT_NOTES_ENCRYPTION_KEY ayarını yapmalıdır."})
            conn = get_db()
            rows = conn.execute("SELECT id, student_id, meeting_at, encrypted_payload FROM parent_meeting_notes WHERE teacher_id = ? ORDER BY meeting_at DESC, id DESC LIMIT 300", (sess["user_id"],)).fetchall()
            notes = []
            try:
                for row in rows:
                    payload = json.loads(cipher.decrypt(row["encrypted_payload"].encode("ascii")).decode("utf-8"))
                    notes.append({"id": row["id"], "student_id": row["student_id"], "meeting_at": row["meeting_at"], **payload})
            except Exception:
                conn.close()
                return self.send_json(503, {"error": "Veli notlarının şifreleme anahtarı geçersiz veya değişmiş."})
            conn.close()
            return self.send_json(200, {"meetings": notes})

        if path == "/api/leaderboard":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            month = datetime.now().strftime("%Y-%m")
            conn = get_db()
            rows = conn.execute(
                """SELECT u.id, u.name, u.specialty, u.institution,
                          CASE WHEN length(u.profile_image) <= 280000 THEN u.profile_image ELSE '' END AS profile_image,
                          COALESCE(p.points, 0) AS points,
                          EXISTS(SELECT 1 FROM teacher_follows f WHERE f.follower_id = ? AND f.followed_id = u.id) AS is_following,
                          CASE
                            WHEN EXISTS(SELECT 1 FROM teacher_friendships ff WHERE ff.status = 'accepted' AND ((ff.requester_id = ? AND ff.recipient_id = u.id) OR (ff.requester_id = u.id AND ff.recipient_id = ?))) THEN 'friends'
                            WHEN EXISTS(SELECT 1 FROM teacher_friendships ff WHERE ff.requester_id = ? AND ff.recipient_id = u.id AND ff.status = 'pending') THEN 'pending_sent'
                            WHEN EXISTS(SELECT 1 FROM teacher_friendships ff WHERE ff.requester_id = u.id AND ff.recipient_id = ? AND ff.status = 'pending') THEN 'pending_received'
                            ELSE 'none'
                          END AS friendship_status
                   FROM users u LEFT JOIN teacher_monthly_points p
                     ON p.teacher_id = u.id AND p.month = ?
                   WHERE u.role = 'teacher' AND u.status = 'approved' AND u.id <> ?
                   ORDER BY is_following ASC,
                     CASE WHEN lower(COALESCE(u.specialty, '')) = lower(COALESCE((SELECT specialty FROM users WHERE id = ?), ''))
                               AND trim(COALESCE(u.specialty, '')) <> '' THEN 0 ELSE 1 END,
                     points DESC, u.name ASC LIMIT 20""",
                (sess["user_id"], sess["user_id"], sess["user_id"], sess["user_id"], sess["user_id"], month, sess["user_id"], sess["user_id"]),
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

        if path in ("/api/search", "/api/search/teachers", "/api/search/topics"):
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Arama için öğretmen girişi gerekli."})
            query = (parse_qs(parsed.query).get("q", [""])[0] or "").strip()[:80].lower()
            if len(query) < 2:
                return self.send_json(200, {"teachers": [], "topics": []})
            pattern = f"%{query}%"
            conn = get_db()
            teachers = [dict(row) for row in conn.execute(
                """SELECT u.id, u.name, u.specialty,
                          CASE WHEN length(u.profile_image) <= 280000 THEN u.profile_image ELSE '' END AS profile_image,
                          EXISTS(SELECT 1 FROM teacher_follows f WHERE f.follower_id = ? AND f.followed_id = u.id) AS is_following
                   FROM users u
                   WHERE u.role = 'teacher' AND u.status = 'approved' AND u.id <> ?
                     AND (lower(u.name) LIKE ? OR lower(COALESCE(u.username, '')) LIKE ? OR lower(COALESCE(u.specialty, '')) LIKE ?)
                   ORDER BY u.name ASC LIMIT 8""",
                (sess["user_id"], sess["user_id"], pattern, pattern, pattern),
            ).fetchall()] if path != "/api/search/topics" else []
            try:
                topics = [dict(row) for row in conn.execute(
                    """SELECT t.id, t.teacher_id, t.title, t.category, t.created_at,
                              u.name AS author_name,
                              (SELECT COUNT(*) FROM forum_replies r WHERE r.topic_id = t.id) AS reply_count
                       FROM forum_topics t JOIN users u ON u.id = t.teacher_id
                       WHERE u.role = 'teacher' AND u.status = 'approved'
                         AND (lower(t.title) LIKE ? OR lower(t.content) LIKE ? OR lower(t.tags) LIKE ?)
                       ORDER BY t.id DESC LIMIT 8""",
                    (pattern, pattern, pattern),
                ).fetchall()] if path != "/api/search/teachers" else []
            except psycopg.errors.DeadlockDetected:
                conn.close()
                return self.send_json(200, {"teachers": teachers, "topics": []})
            conn.close()
            return self.send_json(200, {"teachers": teachers, "topics": topics})

        if path == "/api/profile-records":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            rows = conn.execute(
                """SELECT id, category, title, institution, start_date, end_date, description, created_at
                   FROM teacher_profile_records WHERE teacher_id = ?
                   ORDER BY CASE WHEN end_date = '' THEN start_date ELSE end_date END DESC, id DESC""",
                (sess["user_id"],),
            ).fetchall()
            conn.close()
            return self.send_json(200, {"records": [dict(row) for row in rows]})

        if path == "/api/teacher-colleagues":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            requested_specialty = (parse_qs(parsed.query).get("branch", [""])[0] or "").strip()[:120]
            all_specialties = requested_specialty == "__all__"
            conn = get_db()
            current_user = conn.execute("SELECT specialty FROM users WHERE id = ?", (sess["user_id"],)).fetchone()
            current_specialty = (current_user["specialty"] or "").strip() if current_user else ""
            specialties = [row["specialty"] for row in conn.execute(
                """SELECT DISTINCT trim(specialty) AS specialty FROM users
                   WHERE role = 'teacher' AND status IN ('approved', 'pending') AND trim(specialty) <> ''
                   ORDER BY 1"""
            ).fetchall()]
            selected_specialty = "__all__" if all_specialties else (requested_specialty or current_specialty or "__all__")
            params = []
            specialty_filter = ""
            if selected_specialty != "__all__":
                specialty_filter = "AND lower(trim(specialty)) = lower(?)"
                params.append(selected_specialty)
            teachers = [dict(row) for row in conn.execute(
                f"""SELECT id, name, username, specialty, institution, status,
                           CASE WHEN length(profile_image) <= 280000 THEN profile_image ELSE '' END AS profile_image
                    FROM users WHERE role = 'teacher' AND status IN ('approved', 'pending') {specialty_filter}
                    ORDER BY lower(name) ASC LIMIT 300""",
                params,
            ).fetchall()]
            conn.close()
            return self.send_json(200, {
                "specialties": specialties,
                "current_specialty": current_specialty,
                "selected_specialty": selected_specialty,
                "teachers": teachers,
            })

        if path == "/api/teacher-groups":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            rows = conn.execute(
                """SELECT g.id, g.name, g.description, g.owner_id, g.created_at,
                          CASE WHEN length(COALESCE(g.group_image, '')) <= 350000 THEN COALESCE(g.group_image, '') ELSE '' END AS group_image,
                          (g.owner_id = ?) AS is_owner,
                          (g.owner_id = ? OR COALESCE(mine.role, 'member') = 'admin') AS is_admin,
                          COALESCE(mine.auto_sync_events, TRUE) AS auto_sync_events,
                          (SELECT COUNT(*) FROM teacher_group_members m WHERE m.group_id = g.id) AS member_count,
                          lm.content AS last_message,
                          lm.attachment_kind AS last_attachment_kind,
                          lm.attachment_name AS last_attachment_name,
                          lm.created_at AS last_message_at,
                          lm.message_type AS last_message_type,
                          lm.sender_name AS last_sender_name,
                          (SELECT COUNT(*) FROM teacher_group_messages gm
                           WHERE gm.group_id = g.id
                             AND gm.sender_id <> ?
                             AND gm.id > COALESCE(gr.last_read_message_id, 0)) AS unread_count
                   FROM teacher_groups g
                   JOIN teacher_group_members mine ON mine.group_id = g.id AND mine.teacher_id = ?
                   LEFT JOIN teacher_group_reads gr ON gr.group_id = g.id AND gr.teacher_id = ?
                   LEFT JOIN LATERAL (
                       SELECT m.content, m.attachment_kind, m.attachment_name, m.created_at, m.message_type, u.name AS sender_name
                       FROM teacher_group_messages m
                       JOIN users u ON u.id = m.sender_id
                       WHERE m.group_id = g.id
                       ORDER BY m.id DESC
                       LIMIT 1
                   ) lm ON TRUE
                   ORDER BY COALESCE(lm.created_at, g.created_at) DESC, g.id DESC""",
                (sess["user_id"], sess["user_id"], sess["user_id"], sess["user_id"], sess["user_id"]),
            ).fetchall()
            conn.close()
            groups = [dict(row) for row in rows]
            total_unread = sum(int(g.get("unread_count") or 0) for g in groups)
            return self.send_json(200, {"groups": groups, "total_unread": total_unread})

        group_messages_match = re.fullmatch(r"/api/teacher-groups/(\d+)/messages", path)
        if group_messages_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            group_id = int(group_messages_match.group(1))
            conn = get_db()
            try:
                group = conn.execute(
                    """SELECT g.id, g.name, g.description, g.owner_id, g.created_at,
                              CASE WHEN length(COALESCE(g.group_image, '')) <= 350000 THEN COALESCE(g.group_image, '') ELSE '' END AS group_image,
                              (g.owner_id = ?) AS is_owner,
                              (g.owner_id = ? OR COALESCE(mine.role, 'member') = 'admin') AS is_admin,
                              COALESCE(mine.auto_sync_events, TRUE) AS auto_sync_events,
                              (SELECT COUNT(*) FROM teacher_group_members m WHERE m.group_id = g.id) AS member_count
                       FROM teacher_groups g
                       JOIN teacher_group_members mine ON mine.group_id = g.id AND mine.teacher_id = ?
                       WHERE g.id = ?""",
                    (sess["user_id"], sess["user_id"], sess["user_id"], group_id),
                ).fetchone()
                if not group:
                    return self.send_json(404, {"error": "Grup bulunamadı veya bu gruba üye değilsiniz."})
                rows = conn.execute(
                    """SELECT gm.id, gm.group_id, gm.sender_id, gm.content, gm.message_type,
                              gm.event_title, gm.event_date, gm.event_time,
                              COALESCE(gm.attachment_name, '') AS attachment_name,
                              COALESCE(gm.attachment_url, '') AS attachment_url,
                              COALESCE(gm.attachment_kind, '') AS attachment_kind,
                              COALESCE(gm.attachment_mime, '') AS attachment_mime,
                              COALESCE(gm.attachment_size, 0) AS attachment_size,
                              gm.created_at,
                              u.name AS sender_name, u.specialty AS sender_specialty,
                              CASE WHEN length(u.profile_image) <= 280000 THEN u.profile_image ELSE '' END AS sender_image
                       FROM teacher_group_messages gm
                       JOIN users u ON u.id = gm.sender_id
                       WHERE gm.group_id = ?
                       ORDER BY gm.id DESC
                       LIMIT 200""",
                    (group_id,),
                ).fetchall()
                messages = [dict(r) for r in reversed(rows)]
                if messages:
                    max_id = messages[-1]["id"]
                    conn.execute(
                        """INSERT INTO teacher_group_reads (group_id, teacher_id, last_read_message_id, updated_at)
                           VALUES (?, ?, ?, ?)
                           ON CONFLICT (group_id, teacher_id) DO UPDATE SET
                             last_read_message_id = GREATEST(teacher_group_reads.last_read_message_id, EXCLUDED.last_read_message_id),
                             updated_at = EXCLUDED.updated_at""",
                        (group_id, sess["user_id"], max_id, datetime.now().isoformat()),
                    )
                    conn.commit()
                saved_rows = conn.execute(
                    "SELECT source_agenda_key FROM events WHERE teacher_id = ? AND source_agenda_key LIKE ?",
                    (sess["user_id"], "group-msg:%"),
                ).fetchall()
                saved_keys = [r["source_agenda_key"] for r in saved_rows]
                return self.send_json(200, {
                    "group": dict(group),
                    "messages": messages,
                    "saved_event_keys": saved_keys,
                })
            finally:
                conn.close()

        group_attachment_match = re.fullmatch(r"/api/teacher-groups/(\d+)/attachments/(\d+)", path)
        if group_attachment_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            group_id, msg_id = map(int, group_attachment_match.groups())
            conn = get_db()
            try:
                membership = _get_group_membership(conn, group_id, sess["user_id"])
                if not membership:
                    return self.send_json(404, {"error": "Grup bulunamadı veya üye değilsiniz."})
                row = conn.execute(
                    """SELECT attachment_name, attachment_url, attachment_path, attachment_kind, attachment_mime
                       FROM teacher_group_messages
                       WHERE id = ? AND group_id = ?""",
                    (msg_id, group_id),
                ).fetchone()
                if not row or not (row["attachment_path"] or row["attachment_url"]):
                    return self.send_json(404, {"error": "Ek dosya bulunamadı."})
                att_name = row["attachment_name"] or "dosya"
                att_path = row["attachment_path"] or ""
                att_url = row["attachment_url"] or ""
                att_mime = row["attachment_mime"] or "application/octet-stream"
                att_kind = row["attachment_kind"] or "file"
            finally:
                conn.close()

            file_bytes = _fetch_github_bytes(att_path, att_url)
            if file_bytes is None:
                return self.send_json(502, {"error": "Dosya GitHub deposundan alınamadı."})

            safe_ascii = re.sub(r"[^A-Za-z0-9._-]+", "_", att_name) or "dosya"
            disp_type = "inline" if att_kind == "image" else "attachment"
            self.send_response(200)
            self.send_header("Content-Type", att_mime)
            self.send_header("Content-Length", str(len(file_bytes)))
            self.send_header("Content-Disposition", f'{disp_type}; filename="{safe_ascii}"')
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "private, max-age=3600")
            self.end_headers()
            self.wfile.write(file_bytes)
            return

        group_detail_match = re.fullmatch(r"/api/teacher-groups/(\d+)", path)
        if group_detail_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            group_id = int(group_detail_match.group(1))
            conn = get_db()
            group = conn.execute(
                """SELECT g.id, g.name, g.description, g.owner_id, g.created_at,
                          CASE WHEN length(COALESCE(g.group_image, '')) <= 350000 THEN COALESCE(g.group_image, '') ELSE '' END AS group_image,
                          (g.owner_id = ?) AS is_owner,
                          (g.owner_id = ? OR COALESCE(mine.role, 'member') = 'admin') AS is_admin,
                          COALESCE(mine.auto_sync_events, TRUE) AS auto_sync_events
                   FROM teacher_groups g
                   JOIN teacher_group_members mine ON mine.group_id = g.id AND mine.teacher_id = ?
                   WHERE g.id = ?""",
                (sess["user_id"], sess["user_id"], sess["user_id"], group_id),
            ).fetchone()
            if not group:
                conn.close()
                return self.send_json(404, {"error": "Grup bulunamadı veya bu gruba üye değilsiniz."})
            members = conn.execute(
                """SELECT u.id, u.name, u.username, u.specialty, u.institution,
                          CASE WHEN length(u.profile_image) <= 280000 THEN u.profile_image ELSE '' END AS profile_image,
                          (u.id = ?) AS is_owner,
                          (u.id = ? OR COALESCE(gm.role, 'member') = 'admin') AS is_admin,
                          COALESCE(gm.role, 'member') AS role
                   FROM teacher_group_members gm JOIN users u ON u.id = gm.teacher_id
                   WHERE gm.group_id = ? ORDER BY is_owner DESC, is_admin DESC, lower(u.name) ASC""",
                (group["owner_id"], group["owner_id"], group_id),
            ).fetchall()
            conn.close()
            return self.send_json(200, {"group": dict(group), "members": [dict(row) for row in members]})

        if path == "/api/teacher-messages":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            rows = conn.execute(
                """SELECT m.id, m.sender_id, m.recipient_id, m.content, m.created_at, m.read_at,
                          u.id AS teacher_id, u.name, u.username, u.specialty,
                          CASE WHEN length(u.profile_image) <= 280000 THEN u.profile_image ELSE '' END AS profile_image
                   FROM direct_messages m
                   JOIN users u ON u.id = CASE WHEN m.sender_id = ? THEN m.recipient_id ELSE m.sender_id END
                   WHERE m.sender_id = ? OR m.recipient_id = ?
                   ORDER BY m.id DESC LIMIT 500""",
                (sess["user_id"], sess["user_id"], sess["user_id"]),
            ).fetchall()
            conn.close()
            conversations = {}
            unread_count = 0
            for row in rows:
                item = dict(row)
                other_id = item["teacher_id"]
                if item["recipient_id"] == sess["user_id"] and not item["read_at"]:
                    unread_count += 1
                if other_id not in conversations:
                    conversations[other_id] = {
                        "teacher_id": other_id, "name": item["name"], "username": item["username"],
                        "specialty": item["specialty"], "profile_image": item["profile_image"],
                        "last_message": item["content"], "created_at": item["created_at"],
                        "unread_count": 0,
                    }
                if item["recipient_id"] == sess["user_id"] and not item["read_at"]:
                    conversations[other_id]["unread_count"] += 1
            return self.send_json(200, {"conversations": list(conversations.values()), "unread_count": unread_count})

        message_thread_match = re.fullmatch(r"/api/teacher-messages/(\d+)", path)
        if message_thread_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            teacher_id = int(message_thread_match.group(1))
            if teacher_id == sess["user_id"]:
                return self.send_json(400, {"error": "Kendinize mesaj gönderemezsiniz."})
            conn = get_db()
            teacher = conn.execute(
                """SELECT id, name, username, specialty, role, status,
                          CASE WHEN length(profile_image) <= 280000 THEN profile_image ELSE '' END AS profile_image
                   FROM users
                   WHERE id = ?
                     AND ((role = 'teacher' AND status = 'approved') OR EXISTS (
                       SELECT 1 FROM direct_messages m
                       WHERE (m.sender_id = users.id AND m.recipient_id = ?)
                          OR (m.recipient_id = users.id AND m.sender_id = ?)
                     ))""",
                (teacher_id, sess["user_id"], sess["user_id"]),
            ).fetchone()
            if not teacher:
                conn.close()
                return self.send_json(404, {"error": "Öğretmen bulunamadı."})
            conn.execute("UPDATE direct_messages SET read_at = ? WHERE sender_id = ? AND recipient_id = ? AND read_at IS NULL", (datetime.now().isoformat(), teacher_id, sess["user_id"]))
            conn.commit()
            rows = conn.execute(
                """SELECT id, sender_id, recipient_id, content, created_at, read_at
                   FROM direct_messages WHERE (sender_id = ? AND recipient_id = ?) OR (sender_id = ? AND recipient_id = ?)
                   ORDER BY id DESC LIMIT 200""",
                (sess["user_id"], teacher_id, teacher_id, sess["user_id"]),
            ).fetchall()
            conn.close()
            messages = [dict(row) for row in reversed(rows)]
            return self.send_json(200, {"teacher": dict(teacher), "messages": messages})

        friend_requests_match = path == "/api/teacher-friend-requests"
        if friend_requests_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            rows = conn.execute(
                """SELECT f.requester_id AS id, u.name, u.username, u.specialty, u.profile_image, f.created_at
                   FROM teacher_friendships f JOIN users u ON u.id = f.requester_id
                   WHERE f.recipient_id = ? AND f.status = 'pending' AND u.role = 'teacher' AND u.status = 'approved'
                   ORDER BY f.created_at DESC""", (sess["user_id"],),
            ).fetchall()
            conn.close()
            return self.send_json(200, {"requests": [dict(row) for row in rows]})

        if path == "/api/teacher-friends":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            rows = conn.execute(
                """SELECT u.id, u.name, u.username, u.specialty,
                          CASE WHEN length(u.profile_image) <= 280000 THEN u.profile_image ELSE '' END AS profile_image
                   FROM teacher_friendships f
                   JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.recipient_id ELSE f.requester_id END
                   WHERE (f.requester_id = ? OR f.recipient_id = ?) AND f.status = 'accepted' AND u.role = 'teacher'
                   ORDER BY lower(u.name) ASC""",
                (sess["user_id"], sess["user_id"], sess["user_id"]),
            ).fetchall()
            conn.close()
            return self.send_json(200, {"friends": [dict(row) for row in rows]})

        teacher_profile_match = re.fullmatch(r"/api/teachers/(\d+)/profile", path)
        if teacher_profile_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            teacher_id = int(teacher_profile_match.group(1))
            conn = get_db()
            teacher = conn.execute(
                "SELECT id, name, username, specialty, institution, profile_image, bio, profile_links, status FROM users WHERE id = ? AND role = 'teacher' AND status IN ('approved', 'pending')",
                (teacher_id,),
            ).fetchone()
            if not teacher:
                conn.close()
                return self.send_json(404, {"error": "Öğretmen bulunamadı."})
            following = bool(conn.execute("SELECT 1 FROM teacher_follows WHERE follower_id = ? AND followed_id = ?", (sess["user_id"], teacher_id)).fetchone())
            relation = conn.execute(
                "SELECT requester_id, recipient_id, status FROM teacher_friendships WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)",
                (sess["user_id"], teacher_id, teacher_id, sess["user_id"]),
            ).fetchone()
            friendship_status = "none"
            if relation:
                if relation["status"] == "accepted":
                    friendship_status = "friends"
                elif relation["requester_id"] == sess["user_id"]:
                    friendship_status = "pending_sent"
                else:
                    friendship_status = "pending_received"
            friends = [dict(r) for r in conn.execute(
                """SELECT u.id, u.name, u.specialty, u.institution, u.profile_image
                   FROM teacher_friendships f
                   JOIN users u ON u.id = CASE WHEN f.requester_id = ? THEN f.recipient_id ELSE f.requester_id END
                   WHERE (f.requester_id = ? OR f.recipient_id = ?)
                     AND f.status = 'accepted'
                     AND u.role = 'teacher'
                     AND u.status IN ('approved', 'pending')
                   ORDER BY u.name ASC""",
                (teacher_id, teacher_id, teacher_id),
            ).fetchall()]
            mutual_friends = []
            mutual_groups = []
            if sess["user_id"] != teacher_id:
                viewer_friend_ids = {
                    (r["recipient_id"] if r["requester_id"] == sess["user_id"] else r["requester_id"])
                    for r in conn.execute(
                        "SELECT requester_id, recipient_id FROM teacher_friendships WHERE status = 'accepted' AND (requester_id = ? OR recipient_id = ?)",
                        (sess["user_id"], sess["user_id"]),
                    ).fetchall()
                }
                mutual_friends = [f for f in friends if f["id"] != sess["user_id"] and f["id"] in viewer_friend_ids]
                mutual_groups = [dict(r) for r in conn.execute(
                    """SELECT g.id, g.name, g.description, g.group_image,
                              (SELECT COUNT(*) FROM teacher_group_members mc WHERE mc.group_id = g.id) AS member_count
                       FROM teacher_groups g
                       WHERE (g.owner_id = ? OR EXISTS (SELECT 1 FROM teacher_group_members m1 WHERE m1.group_id = g.id AND m1.teacher_id = ?))
                         AND (g.owner_id = ? OR EXISTS (SELECT 1 FROM teacher_group_members m2 WHERE m2.group_id = g.id AND m2.teacher_id = ?))
                       ORDER BY LOWER(g.name) ASC""",
                    (sess["user_id"], sess["user_id"], teacher_id, teacher_id),
                ).fetchall()]
            conn.close()
            teacher_dict = dict(teacher)
            teacher_dict["bio"] = teacher_dict.get("bio") or ""
            teacher_dict["profile_links"] = _parse_profile_links(teacher_dict.get("profile_links"))
            return self.send_json(200, {
                "teacher": teacher_dict,
                "is_following": following,
                "friendship_status": friendship_status,
                "friends": friends,
                "mutual_friends": mutual_friends,
                "mutual_groups": mutual_groups,
            })

        teacher_ai_contents_match = re.fullmatch(r"/api/teachers/(\d+)/ai-contents", path)
        if teacher_ai_contents_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "AI içerikleri görmek için öğretmen girişi gerekli."})
            teacher_id = int(teacher_ai_contents_match.group(1))
            conn = get_db()
            teacher = conn.execute(
                "SELECT id, name FROM users WHERE id = ? AND role = 'teacher' AND status IN ('approved', 'pending')",
                (teacher_id,),
            ).fetchone()
            if not teacher:
                conn.close()
                return self.send_json(404, {"error": "Öğretmen bulunamadı."})
            contents = [dict(row) for row in conn.execute(
                "SELECT id, title, url, description, created_at FROM teacher_ai_contents WHERE teacher_id = ? ORDER BY id DESC LIMIT 100",
                (teacher_id,),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"teacher": dict(teacher), "contents": contents})

        if path == "/api/my-ai-contents":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(403, {"error": "AI içeriklerinizi yönetmek için öğretmen girişi gerekli."})
            conn = get_db()
            contents = [dict(row) for row in conn.execute(
                "SELECT id, title, url, description, created_at FROM teacher_ai_contents WHERE teacher_id = ? ORDER BY id DESC",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"contents": contents})

        teacher_events_match = re.fullmatch(r"/api/teachers/(\d+)/events", path)
        if teacher_events_match:
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            teacher_id = int(teacher_events_match.group(1))
            conn = get_db()
            teacher = conn.execute("SELECT id, name FROM users WHERE id = ? AND role = 'teacher' AND status IN ('approved', 'pending')", (teacher_id,)).fetchone()
            if not teacher:
                conn.close()
                return self.send_json(404, {"error": "Öğretmen bulunamadı."})
            events = [dict(row) for row in conn.execute(
                "SELECT id, title, event_date, event_time, description FROM events WHERE teacher_id = ? ORDER BY event_date DESC NULLS LAST, event_time DESC NULLS LAST LIMIT 100",
                (teacher_id,),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"teacher": dict(teacher), "events": events})

        post_image_match = re.fullmatch(r"/api/teacher-posts/(\d+)/image", path)
        if post_image_match:
            sess = self.get_session()
            if not sess or sess["role"] not in ("teacher", "moderator", "admin"):
                return self.send_json(401, {"error": "Görseli görmek için giriş yapın."})
            post_id = int(post_image_match.group(1))
            conn = get_db()
            try:
                row = conn.execute(
                    "SELECT image_path, image_url, image_mime FROM teacher_posts WHERE id = ?",
                    (post_id,),
                ).fetchone()
                if not row or not (row["image_path"] or row["image_url"]):
                    return self.send_json(404, {"error": "Paylaşım görseli bulunamadı."})
                img_path = row["image_path"] or ""
                img_url = row["image_url"] or ""
                img_mime = row["image_mime"] or "image/webp"
            finally:
                conn.close()
            file_bytes = _fetch_github_bytes(img_path, img_url)
            if file_bytes is None:
                return self.send_json(502, {"error": "Görsel GitHub deposundan alınamadı."})
            self.send_response(200)
            self.send_header("Content-Type", img_mime)
            self.send_header("Content-Length", str(len(file_bytes)))
            self.send_header("Content-Disposition", "inline")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.send_header("Cache-Control", "private, max-age=3600")
            self.end_headers()
            self.wfile.write(file_bytes)
            return

        if path == "/api/teacher-posts":
            sess = self.get_session()
            if not sess or sess["role"] not in ("teacher", "moderator", "admin"):
                return self.send_json(401, {"error": "Paylaşımları görmek için giriş yapın."})
            qs = parse_qs(parsed.query)
            scope = (qs.get("scope", ["all"])[0] or "all").strip().lower()
            try:
                limit = max(1, min(50, int((qs.get("limit", ["30"])[0] or "30"))))
            except (TypeError, ValueError):
                limit = 30
            conn = get_db()
            try:
                where_sql = ""
                params = []
                if scope == "mine":
                    where_sql = "WHERE p.teacher_id = ?"
                    params.append(sess["user_id"])
                elif scope == "following":
                    where_sql = """WHERE p.teacher_id = ?
                        OR p.teacher_id IN (SELECT followed_id FROM teacher_follows WHERE follower_id = ?)
                        OR p.teacher_id IN (
                            SELECT CASE WHEN requester_id = ? THEN recipient_id ELSE requester_id END
                            FROM teacher_friendships
                            WHERE status = 'accepted' AND (requester_id = ? OR recipient_id = ?)
                        )"""
                    params.extend([sess["user_id"]] * 5)
                rows = [dict(r) for r in conn.execute(
                    f"""SELECT p.id, p.teacher_id, p.category, p.content,
                               COALESCE(NULLIF(p.image_url, ''), CASE WHEN length(COALESCE(p.image_data, '')) <= 700000 THEN COALESCE(p.image_data, '') ELSE '' END) AS image_url,
                               p.link_url, p.created_at,
                               u.name AS author_name, u.specialty AS author_specialty, u.institution AS author_institution,
                               CASE WHEN length(COALESCE(u.profile_image, '')) <= 280000 THEN COALESCE(u.profile_image, '') ELSE '' END AS author_image,
                               (SELECT COUNT(*) FROM teacher_post_likes l WHERE l.post_id = p.id) AS likes_count,
                               EXISTS (SELECT 1 FROM teacher_post_likes ml WHERE ml.post_id = p.id AND ml.teacher_id = ?) AS liked_by_me
                        FROM teacher_posts p
                        JOIN users u ON u.id = p.teacher_id
                        {where_sql}
                        ORDER BY p.id DESC
                        LIMIT ?""",
                    tuple([sess["user_id"], *params, limit]),
                ).fetchall()]
                comments_by_post = {}
                if rows:
                    post_ids = [r["id"] for r in rows]
                    placeholders = ",".join("?" for _ in post_ids)
                    comment_rows = conn.execute(
                        f"""SELECT c.id, c.post_id, c.teacher_id, c.content, c.created_at,
                                   u.name AS author_name, u.specialty AS author_specialty,
                                   CASE WHEN length(COALESCE(u.profile_image, '')) <= 280000 THEN COALESCE(u.profile_image, '') ELSE '' END AS author_image
                            FROM teacher_post_comments c
                            JOIN users u ON u.id = c.teacher_id
                            WHERE c.post_id IN ({placeholders})
                            ORDER BY c.id ASC""",
                        tuple(post_ids),
                    ).fetchall()
                    for cr in comment_rows:
                        cdict = dict(cr)
                        cdict["can_delete"] = (
                            cdict["teacher_id"] == sess["user_id"]
                            or sess["role"] in ("moderator", "admin")
                        )
                        comments_by_post.setdefault(cdict["post_id"], []).append(cdict)
                for row in rows:
                    post_comments = comments_by_post.get(row["id"], [])
                    for citem in post_comments:
                        if row["teacher_id"] == sess["user_id"]:
                            citem["can_delete"] = True
                    row["liked_by_me"] = bool(row["liked_by_me"])
                    row["comments"] = post_comments
                    row["comments_count"] = len(post_comments)
                    row["can_delete"] = (
                        row["teacher_id"] == sess["user_id"]
                        or sess["role"] in ("moderator", "admin")
                    )
                return self.send_json(200, {"posts": rows})
            finally:
                conn.close()

        if path == "/api/forum/topics":
            qs = parse_qs(parsed.query)
            category = (qs.get("category", [None])[0] or "").strip()
            tag = (qs.get("tag", [None])[0] or "").strip().lower()
            conn = get_db()
            where_clauses = []
            params = []
            if category:
                where_clauses.append("t.category = ?")
                params.append(category)
            if tag:
                where_clauses.append("LOWER(t.tags) LIKE ?")
                params.append(f"%{tag}%")
            where_sql = ("WHERE " + " AND ".join(where_clauses)) if where_clauses else ""
            rows = [dict(r) for r in conn.execute(
                f"""SELECT t.id, t.teacher_id, t.title, t.content, t.category, t.tags,
                           t.views, t.likes_count, t.created_at,
                           u.name AS author_name,
                           (SELECT COUNT(*) FROM forum_replies r WHERE r.topic_id = t.id) AS reply_count
                    FROM forum_topics t
                    JOIN users u ON u.id = t.teacher_id
                    {where_sql}
                    ORDER BY t.id DESC
                    LIMIT 50""",
                tuple(params),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"topics": rows})

        if path == "/api/forum/home":
            sess = self.get_session()
            conn = get_db()
            base_select = """
                SELECT t.id, t.title, t.category, t.tags, t.views, t.likes_count, t.created_at,
                       u.name AS author_name,
                       (SELECT COUNT(*) FROM forum_replies r WHERE r.topic_id = t.id) AS reply_count
                FROM forum_topics t
                JOIN users u ON u.id = t.teacher_id
            """
            recent_topics = [dict(r) for r in conn.execute(base_select + " ORDER BY t.id DESC LIMIT 10").fetchall()]
            most_viewed = [dict(r) for r in conn.execute(base_select + " ORDER BY t.views DESC, t.id DESC LIMIT 5").fetchall()]
            latest_replied = [dict(r) for r in conn.execute(
                """SELECT t.id, t.title, t.category, t.views, t.likes_count, t.created_at,
                          u.name AS author_name,
                          COUNT(r.id) AS reply_count,
                          MAX(r.created_at) AS last_reply_at
                   FROM forum_topics t
                   JOIN users u ON u.id = t.teacher_id
                   JOIN forum_replies r ON r.topic_id = t.id
                   GROUP BY t.id, u.name
                   ORDER BY last_reply_at DESC
                   LIMIT 5"""
            ).fetchall()]
            weekly_popular = [dict(r) for r in conn.execute(
                base_select + " ORDER BY (t.likes_count * 3 + t.views + (SELECT COUNT(*) FROM forum_replies r WHERE r.topic_id = t.id) * 2) DESC LIMIT 5"
            ).fetchall()]
            materials = [dict(r) for r in conn.execute(
                base_select + " WHERE t.category = 'Materyal Bankası' ORDER BY t.id DESC LIMIT 5"
            ).fetchall()]
            active_teachers = [dict(r) for r in conn.execute(
                """SELECT u.id, u.name,
                          (SELECT COUNT(*) FROM forum_topics t WHERE t.teacher_id = u.id) AS topic_count,
                          (SELECT COUNT(*) FROM forum_replies r WHERE r.teacher_id = u.id) AS reply_count
                   FROM users u
                   WHERE u.role = 'teacher' AND u.status = 'approved'
                   ORDER BY (
                     (SELECT COUNT(*) FROM forum_topics t WHERE t.teacher_id = u.id) * 2 +
                     (SELECT COUNT(*) FROM forum_replies r WHERE r.teacher_id = u.id)
                   ) DESC, u.name ASC
                   LIMIT 5"""
            ).fetchall()]
            today_str = date.today().isoformat()
            upcoming_events = []
            if sess:
                upcoming_events = [dict(r) for r in conn.execute(
                    "SELECT id, title, event_date FROM events WHERE teacher_id = ? AND event_date >= ? ORDER BY event_date ASC LIMIT 5",
                    (sess["user_id"], today_str),
                ).fetchall()]
            conn.close()
            return self.send_json(200, {
                "recent_topics": recent_topics,
                "most_viewed": most_viewed,
                "latest_replied": latest_replied,
                "weekly_popular": weekly_popular,
                "materials": materials,
                "active_teachers": active_teachers,
                "upcoming_events": upcoming_events,
            })

        if path == "/api/forum/replies":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            topic_id = parse_qs(parsed.query).get("topic_id", [None])[0]
            if not topic_id or not str(topic_id).isdigit():
                return self.send_json(400, {"error": "Geçerli bir konu ID girin."})
            conn = get_db()
            conn.execute("UPDATE forum_topics SET views = views + 1 WHERE id = ?", (int(topic_id),))
            conn.commit()
            topic = conn.execute(
                """SELECT t.id, t.teacher_id, t.title, t.content, t.category, t.tags,
                          t.views, t.likes_count, t.created_at, u.name AS author_name
                   FROM forum_topics t
                   JOIN users u ON u.id = t.teacher_id
                   WHERE t.id = ?""",
                (int(topic_id),),
            ).fetchone()
            if not topic:
                conn.close()
                return self.send_json(404, {"error": "Konu bulunamadı."})
            liked = conn.execute(
                "SELECT 1 FROM forum_topic_likes WHERE topic_id = ? AND user_id = ?",
                (int(topic_id), sess["user_id"]),
            ).fetchone() is not None
            replies = [dict(r) for r in conn.execute(
                """SELECT r.id, r.topic_id, r.teacher_id, r.content, r.is_helpful, r.created_at, u.name AS author_name
                   FROM forum_replies r
                   JOIN users u ON u.id = r.teacher_id
                   WHERE r.topic_id = ?
                   ORDER BY r.is_helpful DESC, r.id ASC""",
                (int(topic_id),),
            ).fetchall()]
            conn.close()
            topic_dict = dict(topic)
            topic_dict["liked_by_me"] = liked
            return self.send_json(200, {"topic": topic_dict, "replies": replies})

        if path == "/api/events":
            sess = self.get_session()
            if not sess:
                return self.send_json(401, {"error": "Yetkisiz erişim."})
            conn = get_db()
            rows = [dict(r) for r in conn.execute(
                """SELECT e.*, c.name as class_name FROM events e
                   LEFT JOIN classes c ON e.class_id = c.id AND c.teacher_id = e.teacher_id
                   WHERE e.teacher_id = ? ORDER BY e.event_date ASC NULLS LAST, e.event_time ASC NULLS LAST""",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"events": rows})

        if path == "/api/teacher-agenda":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(401, {"error": "Öğretmen girişi gerekli."})
            conn = get_db()
            row = conn.execute(
                "SELECT programs_json, projects_json, events_json, links_json, files_json, revision FROM teacher_agendas WHERE teacher_id = ?",
                (sess["user_id"],),
            ).fetchone()
            conn.close()
            if not row:
                return self.send_json(200, {"agenda": {"programs": [], "projects": [], "events": [], "links": [], "files": []}, "revision": 0})
            return self.send_json(200, {
                "agenda": {
                    "programs": json.loads(row["programs_json"]),
                    "projects": json.loads(row["projects_json"]),
                    "events": json.loads(row["events_json"]),
                    "links": json.loads(row["links_json"]),
                    "files": json.loads(row["files_json"]),
                },
                "revision": row["revision"],
            })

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

        if path == "/api/suggestions":
            sess = self.get_session()
            if not sess or sess["role"] != "teacher":
                return self.send_json(403, {"error": "Önerilerinizi görmek için öğretmen girişi gerekli."})
            conn = get_db()
            messages = [dict(row) for row in conn.execute(
                "SELECT id, category, subject, message, status, created_at, read_at FROM suggestion_messages WHERE teacher_id = ? ORDER BY id DESC LIMIT 50",
                (sess["user_id"],),
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"messages": messages})

        if path == "/api/moderator/suggestions":
            sess = self.get_session()
            if not sess or sess["role"] not in ("moderator", "admin"):
                return self.send_json(403, {"error": "Öneri gelen kutusu moderatörlere açıktır."})
            conn = get_db()
            messages = [dict(row) for row in conn.execute(
                """SELECT m.id, m.category, m.subject, m.message, m.status, m.created_at,
                          m.read_at, u.name AS sender_name, u.email AS sender_email
                   FROM suggestion_messages m JOIN users u ON u.id = m.teacher_id
                   ORDER BY CASE WHEN m.status = 'new' THEN 0 ELSE 1 END, m.id DESC LIMIT 200"""
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"messages": messages})

        if path == "/api/moderator/overview":
            sess = self.get_session()
            if not sess or sess["role"] != "moderator":
                return self.send_json(403, {"error": "Moderatör yetkisi gerekli."})
            conn = get_db()
            users = [dict(r) for r in conn.execute(
                """SELECT id, name, email, status, email_verified, created_at
                   FROM users WHERE role = 'teacher'
                   ORDER BY CASE WHEN status = 'pending' THEN 0 ELSE 1 END, id DESC LIMIT 100"""
            ).fetchall()]
            conn.close()
            return self.send_json(200, {"users": users})

        if path == "/api/admin/overview":
            sess = self.get_session()
            if not sess or sess["role"] != "admin":
                return self.send_json(403, {"error": "Yönetici yetkisi gerekli."})
            conn = get_db()
            users = [dict(r) for r in conn.execute(
                "SELECT id, name, email, role, status, email_verified, certificate_path, tokens_remaining, tokens_monthly_limit, ai_used_today, ai_daily_limit, created_at FROM users WHERE role IN ('teacher', 'moderator') ORDER BY id DESC"
            ).fetchall()]
            audit_logs = [dict(r) for r in conn.execute("SELECT * FROM audit_logs ORDER BY id DESC LIMIT 50").fetchall()]
            token_logs = [dict(r) for r in conn.execute("SELECT t.*, u.email FROM token_logs t JOIN users u ON t.user_id = u.id ORDER BY t.id DESC LIMIT 50").fetchall()]
            all_classes = [dict(r) for r in conn.execute("SELECT c.*, u.name as teacher_name FROM classes c JOIN users u ON c.teacher_id = u.id ORDER BY c.id DESC LIMIT 50").fetchall()]
            all_events = [dict(r) for r in conn.execute("SELECT e.*, u.name as teacher_name FROM events e JOIN users u ON e.teacher_id = u.id ORDER BY e.event_date DESC LIMIT 50").fetchall()]
            conn.close()
            gh_token, gh_repo, gh_branch = _github_storage_config()
            return self.send_json(200, {
                "users": users,
                "audit_logs": audit_logs,
                "token_logs": token_logs,
                "all_classes": all_classes,
                "all_events": all_events,
                "github_storage": {
                    "configured": bool(gh_token),
                    "repo": gh_repo,
                    "branch": gh_branch,
                },
            })

        # Static files
        if path == "/" or path in ("/admin-giris", "/moderator-giris"):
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
            if os.path.basename(file_path) == "sw.js":
                self.send_header("Cache-Control", "no-cache")
            self.end_headers()
            self.wfile.write(content)
            return

        self.send_json(404, {"error": "Sayfa bulunamadı."})

    def do_POST(self):
        if not self.check_rate_limit():
            return
        path = urlparse(self.path).path
        ip = self.get_client_ip()

        try:
            data = self.read_json_body()
        except Exception:
            return self.send_json(400, {"error": "Geçersiz JSON verisi."})

        if path == "/api/register":
            name = (data.get("name") or "").strip()
            email = str(data.get("email") or "").strip().lower()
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

        if path == "/api/captcha/verify":
            captcha_id = str(data.get("captcha_id") or "")
            captcha_answer = str(data.get("captcha_answer") or "").strip()
            if data.get("human_confirmed") is not True or not captcha_id or not captcha_answer:
                return self.send_json(400, {"error": "Önce insan doğrulamasını tamamlayın."})
            expected_hash = hashlib.sha256(f"{captcha_id}:{captcha_answer}".encode("utf-8")).hexdigest()
            conn = get_db()
            valid_captcha = conn.execute(
                "DELETE FROM login_captchas WHERE challenge_id = ? AND answer_hash = ? AND expires_at > ? RETURNING challenge_id",
                (captcha_id, expected_hash, time.time()),
            ).fetchone()
            conn.execute("DELETE FROM human_verifications WHERE expires_at <= ?", (time.time(),))
            if not valid_captcha:
                conn.commit()
                conn.close()
                return self.send_json(400, {"error": "İnsan doğrulaması yanlış veya süresi dolmuş. Soruyu yenileyip tekrar deneyin."})
            human_token = secrets.token_urlsafe(32)
            token_hash = hashlib.sha256(human_token.encode("utf-8")).hexdigest()
            conn.execute(
                "INSERT INTO human_verifications (token_hash, expires_at) VALUES (?, ?)",
                (token_hash, time.time() + 10 * 365 * 24 * 60 * 60),
            )
            conn.commit()
            conn.close()
            return self.send_json(200, {"human_token": human_token})

        if path == "/api/password/forgot":
            email = str(data.get("email") or "").strip().lower()
            if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
                return self.send_json(400, {"error": "Geçerli bir e-posta adresi girin."})
            now = time.time()
            email_bucket = "password-reset-email:" + hashlib.sha256(email.encode("utf-8")).hexdigest()
            ip_bucket = "password-reset-ip:" + hashlib.sha256(ip.encode("utf-8")).hexdigest()
            if login_locked_until(email_bucket) > now or login_locked_until(ip_bucket) > now:
                return self.send_json(429, {"error": "Çok fazla şifre yenileme isteği gönderildi. Daha sonra tekrar deneyin."})
            email_rate = increment_rate_limit(email_bucket, now, 1800, lock_after=5, lock_seconds=1800)
            ip_rate = increment_rate_limit(ip_bucket, now, 3600, lock_after=10, lock_seconds=3600)
            if email_rate["blocked_until"] > now or ip_rate["blocked_until"] > now:
                return self.send_json(429, {"error": "Çok fazla şifre yenileme isteği gönderildi. Daha sonra tekrar deneyin."})

            conn = get_db()
            user = conn.execute("SELECT id FROM users WHERE lower(email) = ?", (email,)).fetchone()
            reset_url = None
            token_hash = None
            if user:
                reset_token = secrets.token_urlsafe(32)
                token_hash = hashlib.sha256(reset_token.encode("utf-8")).hexdigest()
                conn.execute("DELETE FROM password_reset_tokens WHERE user_id = ?", (user["id"],))
                conn.execute(
                    "INSERT INTO password_reset_tokens (token_hash, user_id, expires_at) VALUES (?, ?, ?)",
                    (token_hash, user["id"], now + 30 * 60),
                )
                reset_url = f"{os.environ.get('APP_BASE_URL', 'https://ogretmenajanda.vercel.app').rstrip('/')}/?reset_password={reset_token}"
            conn.commit()
            conn.close()

            try:
                send_password_reset_email(email, reset_url)
            except Exception as exc:
                print(f"Password reset email failed: {type(exc).__name__}")
                if token_hash:
                    cleanup_conn = get_db()
                    cleanup_conn.execute("DELETE FROM password_reset_tokens WHERE token_hash = ?", (token_hash,))
                    cleanup_conn.commit()
                    cleanup_conn.close()
                return self.send_json(503, {"error": "Şifre yenileme e-postası şu anda gönderilemedi. Lütfen daha sonra tekrar deneyin."})
            return self.send_json(200, {"message": "Bu e-posta hesabınızla eşleşiyorsa 30 dakika geçerli şifre yenileme bağlantısı gönderildi."})

        if path == "/api/password/reset":
            reset_token = str(data.get("token") or "").strip()
            new_password = data.get("password") or ""
            if not isinstance(new_password, str) or len(new_password) < 8 or len(new_password) > 256:
                return self.send_json(400, {"error": "Yeni şifre 8-256 karakter olmalıdır."})
            token_hash = hashlib.sha256(reset_token.encode("utf-8")).hexdigest()
            conn = get_db()
            token_row = conn.execute(
                "DELETE FROM password_reset_tokens WHERE token_hash = ? AND expires_at > ? RETURNING user_id",
                (token_hash, time.time()),
            ).fetchone()
            if not token_row:
                conn.close()
                return self.send_json(400, {"error": "Şifre yenileme bağlantısı geçersiz veya süresi dolmuş. Yeni bir bağlantı isteyin."})
            user_id = token_row["user_id"]
            conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(new_password), user_id))
            conn.execute("DELETE FROM password_reset_tokens WHERE user_id = ?", (user_id,))
            conn.execute("DELETE FROM sessions WHERE user_id = ?", (user_id,))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Şifreniz yenilendi. Yeni şifrenizle giriş yapabilirsiniz."})

        if path == "/api/auto-login":
            is_admin_portal = bool(data.get("admin_portal", False))
            is_moderator_portal = bool(data.get("moderator_portal", False))
            if not ip:
                return self.send_json(200, {"authenticated": False})
            now = time.time()
            conn = get_db()
            try:
                if is_admin_portal:
                    role_filter = ("admin",)
                elif is_moderator_portal:
                    role_filter = ("moderator",)
                else:
                    role_filter = ("teacher", "moderator")
                placeholders = ",".join("?" for _ in role_filter)
                row = conn.execute(
                    f"""SELECT s.* FROM sessions s
                        JOIN users u ON u.id = s.user_id
                        WHERE s.ip_address = ?
                          AND s.remember_me = TRUE
                          AND s.role IN ({placeholders})
                          AND (u.role IN ('admin', 'moderator') OR u.status IN ('approved', 'pending'))
                        ORDER BY s.expires_at DESC
                        LIMIT 1""",
                    (ip, *role_filter),
                ).fetchone()
                if not row:
                    return self.send_json(200, {"authenticated": False})
                new_exp = now + REMEMBER_SESSION_TIMEOUT_SEC
                conn.execute("UPDATE sessions SET expires_at = ? WHERE token = ?", (new_exp, row["token"]))
                conn.commit()
                return self.send_json(200, {
                    "authenticated": True,
                    "token": row["token"],
                    "csrf_token": row["csrf_token"],
                    "role": row["role"],
                })
            finally:
                conn.close()

        if path == "/api/login":
            login_input = (data.get("identifier") or data.get("email") or "").strip().lower()
            lookup_username = login_input[1:] if (login_input.startswith("@") and "@" not in login_input[1:]) else login_input
            password = data.get("password") or ""
            remember_me = bool(data.get("remember_me", True))
            is_admin_portal = bool(data.get("admin_portal", False))
            is_moderator_portal = bool(data.get("moderator_portal", False))
            now = time.time()
            lock_key = hashlib.sha256(f"{ip}:{login_input}".encode("utf-8")).hexdigest()
            login_bucket = f"login:{lock_key}"
            issued_human_token = ""

            conn = get_db()
            try:

                lock_row = conn.execute(
                    "SELECT blocked_until FROM api_rate_limits WHERE bucket_key = ?",
                    (login_bucket,),
                ).fetchone()
                if lock_row and now < lock_row["blocked_until"]:
                    conn.commit()
                    return self.send_json(429, {"error": "Çok fazla hatalı deneme. Hesap geçici olarak kilitlendi."})

                user = conn.execute(
                    "SELECT * FROM users WHERE lower(trim(email)) = ? OR (username IS NOT NULL AND trim(username) <> '' AND lower(trim(username)) = ?) LIMIT 1",
                    (login_input, lookup_username),
                ).fetchone()
                conn.commit()
            finally:
                conn.close()

            if not user or not verify_password(password, user["password_hash"]):
                increment_rate_limit(login_bucket, time.time(), 300, lock_after=5, lock_seconds=300)
                log_audit(None, login_input, "LOGIN_FAILED", "Hatalı giriş denemesi", ip)
                return self.send_json(401, {"error": "E-posta/kullanıcı adı veya şifre hatalı."})

            if is_admin_portal and user["role"] != "admin":
                return self.send_json(403, {"error": "Bu panel yalnızca yöneticiler içindir."})
            if is_moderator_portal and user["role"] != "moderator":
                return self.send_json(403, {"error": "Bu panel yalnızca moderatörler içindir."})
            if not is_admin_portal and not is_moderator_portal and user["role"] == "admin":
                return self.send_json(403, {"error": "Bu hesap için ayrılmış giriş adresini kullanın."})
            if user["role"] not in ("admin", "moderator") and user["status"] not in ("approved", "pending"):
                return self.send_json(403, {"error": f"Hesap durumunuz: {user['status']}. Yönetici onayı olmadan giriş yapılamaz."})

            token = secrets.token_hex(24)
            csrf = secrets.token_hex(16)
            session_ttl = REMEMBER_SESSION_TIMEOUT_SEC if remember_me else SESSION_TIMEOUT_SEC
            session_conn = get_db()
            try:
                session_conn.execute("DELETE FROM api_rate_limits WHERE bucket_key = ?", (login_bucket,))
                session_conn.execute(
                    """INSERT INTO sessions
                       (token, user_id, role, email, name, csrf_token, expires_at, ip_address, remember_me)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                    (token, user["id"], user["role"], user["email"], user["name"], csrf,
                     time.time() + session_ttl, ip, remember_me),
                )
                session_conn.execute(
                    "INSERT INTO audit_logs (user_id, actor_email, action, details, ip_address, created_at) VALUES (?, ?, ?, ?, ?, ?)",
                    (user["id"], user["email"], "LOGIN_SUCCESS", f"Rol: {user['role']}", ip, datetime.now().isoformat()),
                )
                session_conn.commit()
            finally:
                session_conn.close()
            payload = {"token": token, "csrf_token": csrf, "role": user["role"]}
            if issued_human_token:
                payload["human_token"] = issued_human_token
            return self.send_json(200, payload)

        if path == "/api/logout":
            auth = self.headers.get("Authorization", "").replace("Bearer ", "").strip()
            sess = self.get_session()
            conn = get_db()
            if sess and ip:
                conn.execute("DELETE FROM sessions WHERE token = ? OR (user_id = ? AND ip_address = ?)", (auth, sess["user_id"], ip))
            else:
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

        if path == "/api/my-ai-contents":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "AI içeriklerinizi öğretmen hesabı kaydedebilir."})
            title = str(data.get("title") or "").strip()
            url = str(data.get("url") or "").strip()
            description = str(data.get("description") or "").strip()
            parsed_url = urlparse(url)
            if not 3 <= len(title) <= 160 or len(url) > 2048 or parsed_url.scheme not in ("http", "https") or not parsed_url.netloc or len(description) > 1000:
                return self.send_json(400, {"error": "Başlık, geçerli http/https adresi ve en fazla 1000 karakterlik açıklama girin."})
            conn = get_db()
            result = conn.execute(
                "INSERT INTO teacher_ai_contents (teacher_id, title, url, description, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id",
                (sess["user_id"], title, url, description, datetime.now().isoformat()),
            ).fetchone()
            conn.commit()
            conn.close()
            return self.send_json(201, {"id": result["id"], "message": "AI içeriğiniz kaydedildi ve öğretmen profilinizde paylaşıldı."})

        if path == "/api/suggestions":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öneri ve istekleri öğretmen hesabı gönderebilir."})
            category = str(data.get("category") or "").strip()
            subject = str(data.get("subject") or "").strip()
            message = str(data.get("message") or "").strip()
            if category not in ("Öneri", "İstek") or not 3 <= len(subject) <= 120 or not 5 <= len(message) <= 3000:
                return self.send_json(400, {"error": "Tür, 3–120 karakterlik konu ve 5–3000 karakterlik mesaj girin."})
            conn = get_db()
            row = conn.execute(
                """INSERT INTO suggestion_messages (teacher_id, category, subject, message, created_at)
                   VALUES (?, ?, ?, ?, ?) RETURNING id""",
                (sess["user_id"], category, subject, message, datetime.now().isoformat()),
            ).fetchone()
            conn.commit()
            conn.close()
            return self.send_json(201, {"id": row["id"], "message": "Mesajınız moderatörlere iletildi."})

        if path == "/api/moderator/suggestions/read":
            if sess["role"] not in ("moderator", "admin"):
                return self.send_json(403, {"error": "Moderatör yetkisi gerekli."})
            try:
                message_id = int(data.get("message_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Geçerli bir mesaj seçin."})
            conn = get_db()
            updated = conn.execute(
                "UPDATE suggestion_messages SET status = 'read', read_at = ? WHERE id = ?",
                (datetime.now().isoformat(), message_id),
            ).rowcount
            conn.commit()
            conn.close()
            if not updated:
                return self.send_json(404, {"error": "Mesaj bulunamadı."})
            return self.send_json(200, {"message": "Mesaj okundu olarak işaretlendi."})

        if path == "/api/profile-records":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            category = str(data.get("category") or "").strip()
            title = str(data.get("title") or "").strip()
            institution = str(data.get("institution") or "").strip()
            start_date = str(data.get("start_date") or "").strip()
            end_date = str(data.get("end_date") or "").strip()
            description = str(data.get("description") or "").strip()
            allowed_categories = {"experience", "education", "training", "career", "certificate", "award"}
            try:
                if start_date:
                    date.fromisoformat(start_date)
                if end_date:
                    date.fromisoformat(end_date)
                if start_date and end_date and end_date < start_date:
                    raise ValueError
                if category not in allowed_categories or not title or len(title) > 160 or len(institution) > 160 or len(description) > 2000:
                    raise ValueError
            except ValueError:
                return self.send_json(400, {"error": "Başlık, kategori, tarih ve açıklama uzunluklarını kontrol edin."})
            conn = get_db()
            conn.execute(
                """INSERT INTO teacher_profile_records
                   (teacher_id, category, title, institution, start_date, end_date, description, created_at)
                   VALUES (?, ?, ?, ?, ?, ?, ?, ?)""",
                (sess["user_id"], category, title, institution, start_date, end_date, description, datetime.now().isoformat()),
            )
            conn.commit()
            conn.close()
            return self.send_json(201, {"message": "Özgeçmiş kaydı eklendi."})

        if path == "/api/teacher-groups":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            name = str(data.get("name") or "").strip()
            description = str(data.get("description") or "").strip()
            if not name or len(name) > 80 or len(description) > 300:
                return self.send_json(400, {"error": "Grup adı 1–80, açıklama en fazla 300 karakter olmalıdır."})
            try:
                group_image = _validate_image_data_url(data.get("group_image") or "")
            except ValueError as exc:
                return self.send_json(400, {"error": str(exc)})
            conn = get_db()
            created_at = datetime.now().isoformat()
            row = conn.execute(
                "INSERT INTO teacher_groups (owner_id, name, description, group_image, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id",
                (sess["user_id"], name, description, group_image, created_at),
            ).fetchone()
            group_id = row["id"]
            conn.execute(
                "INSERT INTO teacher_group_members (group_id, teacher_id, added_by, added_at, role) VALUES (?, ?, ?, ?, 'admin')",
                (group_id, sess["user_id"], sess["user_id"], created_at),
            )
            conn.commit()
            conn.close()
            return self.send_json(201, {"id": group_id, "message": "Grup oluşturuldu."})

        group_add_member_match = re.fullmatch(r"/api/teacher-groups/(\d+)/members", path)
        if group_add_member_match:
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            group_id = int(group_add_member_match.group(1))
            try:
                teacher_id = int(data.get("teacher_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Bir öğretmen seçin."})
            conn = get_db()
            membership = _get_group_membership(conn, group_id, sess["user_id"])
            if not membership or not membership["is_admin"]:
                conn.close()
                return self.send_json(403, {"error": "Bu gruba üye eklemek için grup yöneticisi olmalısınız."})
            teacher = conn.execute("SELECT id FROM users WHERE id = ? AND role = 'teacher' AND status = 'approved'", (teacher_id,)).fetchone()
            if not teacher:
                conn.close()
                return self.send_json(404, {"error": "Onaylı öğretmen bulunamadı."})
            if conn.execute("SELECT 1 FROM teacher_group_members WHERE group_id = ? AND teacher_id = ?", (group_id, teacher_id)).fetchone():
                conn.close()
                return self.send_json(409, {"error": "Bu öğretmen zaten grupta."})
            conn.execute(
                "INSERT INTO teacher_group_members (group_id, teacher_id, added_by, added_at, role) VALUES (?, ?, ?, ?, 'member')",
                (group_id, teacher_id, sess["user_id"], datetime.now().isoformat()),
            )
            conn.commit()
            conn.close()
            return self.send_json(201, {"message": "Öğretmen gruba eklendi."})

        group_msg_post_match = re.fullmatch(r"/api/teacher-groups/(\d+)/messages", path)
        if group_msg_post_match:
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            group_id = int(group_msg_post_match.group(1))
            message_type = "event" if data.get("message_type") == "event" else "text"
            raw_content = str(data.get("content") or "").strip()
            explicit_title = str(data.get("event_title") or "").strip()
            explicit_date = str(data.get("event_date") or "").strip()
            explicit_time = str(data.get("event_time") or "").strip()
            attachment_payload = data.get("attachment")

            if message_type == "event":
                if not explicit_title or not explicit_date:
                    return self.send_json(400, {"error": "Etkinlik başlığı ve tarihi zorunludur."})
                if not raw_content:
                    raw_content = f"{explicit_title} ({explicit_date}{f' · {explicit_time}' if explicit_time else ''})"
            if not raw_content and not attachment_payload:
                return self.send_json(400, {"error": "Mesaj yazın veya resim/dosya ekleyin."})
            if len(raw_content) > 2000:
                return self.send_json(400, {"error": "Mesaj en fazla 2000 karakter olabilir."})

            try:
                ev_title, ev_date, ev_time, auto_sync = extract_event_from_text(
                    raw_content, explicit_title, explicit_date, explicit_time
                )
            except ValueError:
                return self.send_json(400, {"error": "Etkinlik tarihi geçerli değil."})

            conn = get_db()
            try:
                membership = conn.execute(
                    """SELECT g.id, g.name
                       FROM teacher_groups g
                       JOIN teacher_group_members m ON m.group_id = g.id AND m.teacher_id = ?
                       WHERE g.id = ?""",
                    (sess["user_id"], group_id),
                ).fetchone()
                if not membership:
                    return self.send_json(404, {"error": "Grup bulunamadı veya bu gruba üye değilsiniz."})

                att_kind = ""
                att_name = ""
                att_mime = ""
                att_size = 0
                att_path = ""
                att_url = ""
                if attachment_payload:
                    try:
                        att_kind, att_name, att_mime, att_size, att_path, att_url = _upload_group_attachment_to_github(
                            group_id, sess["user_id"], attachment_payload
                        )
                    except ValueError as err:
                        return self.send_json(400, {"error": str(err)})
                    except RuntimeError as err:
                        return self.send_json(503, {"error": str(err)})
                    except Exception:
                        return self.send_json(502, {"error": "Dosya GitHub'a yüklenemedi. Lütfen tekrar deneyin."})

                now_iso = datetime.now().isoformat()
                inserted = conn.execute(
                    """INSERT INTO teacher_group_messages
                       (group_id, sender_id, content, message_type, event_title, event_date, event_time,
                        attachment_name, attachment_url, attachment_path, attachment_kind, attachment_mime, attachment_size, created_at)
                       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                       RETURNING id, group_id, sender_id, content, message_type, event_title, event_date, event_time,
                                 attachment_name, attachment_url, attachment_kind, attachment_mime, attachment_size, created_at""",
                    (
                        group_id, sess["user_id"], raw_content, message_type, ev_title, ev_date, ev_time,
                        att_name, att_url, att_path, att_kind, att_mime, att_size, now_iso,
                    ),
                ).fetchone()
                msg_id = inserted["id"]
                conn.execute(
                    """INSERT INTO teacher_group_reads (group_id, teacher_id, last_read_message_id, updated_at)
                       VALUES (?, ?, ?, ?)
                       ON CONFLICT (group_id, teacher_id) DO UPDATE SET
                         last_read_message_id = GREATEST(teacher_group_reads.last_read_message_id, EXCLUDED.last_read_message_id),
                         updated_at = EXCLUDED.updated_at""",
                    (group_id, sess["user_id"], msg_id, now_iso),
                )

                synced_count = 0
                if auto_sync and ev_date and ev_title:
                    sync_members = conn.execute(
                        "SELECT teacher_id FROM teacher_group_members WHERE group_id = ? AND auto_sync_events = TRUE",
                        (group_id,),
                    ).fetchall()
                    member_ids = [r["teacher_id"] for r in sync_members]
                    synced_count = _sync_group_message_to_events(
                        conn, msg_id, membership["name"], ev_title, ev_date, ev_time, raw_content, member_ids, now_iso
                    )

                sender_row = conn.execute(
                    "SELECT name, specialty, CASE WHEN length(profile_image) <= 280000 THEN profile_image ELSE '' END AS profile_image FROM users WHERE id = ?",
                    (sess["user_id"],),
                ).fetchone()
                conn.commit()
                msg_dict = dict(inserted)
                msg_dict["sender_name"] = sender_row["name"] if sender_row else sess["name"]
                msg_dict["sender_specialty"] = sender_row["specialty"] if sender_row else ""
                msg_dict["sender_image"] = sender_row["profile_image"] if sender_row else ""
                return self.send_json(201, {
                    "message_item": msg_dict,
                    "synced_members_count": synced_count,
                    "auto_synced": bool(auto_sync and ev_date and ev_title),
                })
            finally:
                conn.close()

        group_sync_match = re.fullmatch(r"/api/teacher-groups/(\d+)/sync-event", path)
        if group_sync_match:
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            group_id = int(group_sync_match.group(1))
            try:
                msg_id = int(data.get("message_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Geçerli bir mesaj seçin."})
            conn = get_db()
            try:
                row = conn.execute(
                    """SELECT gm.id, gm.content, gm.event_title, gm.event_date, gm.event_time, g.name AS group_name
                       FROM teacher_group_messages gm
                       JOIN teacher_groups g ON g.id = gm.group_id
                       JOIN teacher_group_members m ON m.group_id = g.id AND m.teacher_id = ?
                       WHERE gm.id = ? AND gm.group_id = ?""",
                    (sess["user_id"], msg_id, group_id),
                ).fetchone()
                if not row:
                    return self.send_json(404, {"error": "Grup mesajı bulunamadı."})
                if not row["event_date"]:
                    return self.send_json(400, {"error": "Bu mesajda takvime eklenecek bir tarih bulunamadı."})
                title = row["event_title"] or row["content"][:120]
                inserted = _sync_group_message_to_events(
                    conn, row["id"], row["group_name"], title, row["event_date"], row["event_time"] or "", row["content"], [sess["user_id"]], datetime.now().isoformat()
                )
                conn.commit()
                return self.send_json(201, {
                    "message": "Etkinlik takviminize eklendi." if inserted else "Bu etkinlik zaten takviminizde kayıtlı.",
                    "already_exists": inserted == 0,
                })
            finally:
                conn.close()

        if path == "/api/teacher-posts":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Paylaşım oluşturmak için öğretmen girişi gerekli."})
            content = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", str(data.get("content") or "")).strip()
            category = str(data.get("category") or "Genel").strip()[:40] or "Genel"
            link_url = str(data.get("link_url") or "").strip()[:300]
            try:
                image_data_url = _validate_image_data_url(data.get("image_data") or "", max_len=680_000)
            except ValueError as err:
                return self.send_json(400, {"error": str(err)})
            if not content and not image_data_url:
                return self.send_json(400, {"error": "Paylaşım metni veya fotoğraf ekleyin."})
            if len(content) > 2000:
                return self.send_json(400, {"error": "Paylaşım metni en fazla 2000 karakter olabilir."})
            if link_url:
                if not re.match(r"^https?://", link_url, re.I):
                    if ":" in link_url.split("/", 1)[0]:
                        return self.send_json(400, {"error": "Bağlantı adresi http:// veya https:// ile başlamalıdır."})
                    link_url = f"https://{link_url}"
                if not re.fullmatch(r"https?://[^\s]+\.[^\s]+", link_url, re.I):
                    return self.send_json(400, {"error": "Geçerli bir web bağlantısı girin."})
            image_mime = ""
            image_path = ""
            image_url = ""
            if image_data_url:
                try:
                    image_mime, image_path, image_url = _upload_post_image_to_github(sess["user_id"], image_data_url)
                except ValueError as err:
                    return self.send_json(400, {"error": str(err)})
                except RuntimeError as err:
                    return self.send_json(503, {"error": str(err)})
                except Exception:
                    return self.send_json(502, {"error": "Görsel GitHub'a yüklenemedi. Lütfen tekrar deneyin."})
            now_iso = datetime.now().isoformat()
            conn = get_db()
            try:
                row = conn.execute(
                    """INSERT INTO teacher_posts (teacher_id, category, content, image_data, image_url, image_path, image_mime, link_url, created_at)
                       VALUES (?, ?, ?, '', ?, ?, ?, ?, ?) RETURNING id""",
                    (sess["user_id"], category, content, image_url, image_path, image_mime, link_url, now_iso),
                ).fetchone()
                author = conn.execute(
                    """SELECT name, specialty, institution,
                              CASE WHEN length(COALESCE(profile_image, '')) <= 280000 THEN COALESCE(profile_image, '') ELSE '' END AS profile_image
                       FROM users WHERE id = ?""",
                    (sess["user_id"],),
                ).fetchone()
                conn.commit()
                return self.send_json(201, {
                    "message": "Paylaşımınız yayınlandı.",
                    "post": {
                        "id": row["id"],
                        "teacher_id": sess["user_id"],
                        "category": category,
                        "content": content,
                        "image_url": image_url,
                        "link_url": link_url,
                        "created_at": now_iso,
                        "author_name": author["name"] if author else sess["name"],
                        "author_specialty": author["specialty"] if author else "",
                        "author_institution": author["institution"] if author else "",
                        "author_image": author["profile_image"] if author else "",
                        "likes_count": 0,
                        "liked_by_me": False,
                        "comments_count": 0,
                        "comments": [],
                        "can_delete": True,
                    },
                })
            finally:
                conn.close()

        post_like_match = re.fullmatch(r"/api/teacher-posts/(\d+)/like", path)
        if post_like_match:
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Beğenmek için öğretmen girişi gerekli."})
            post_id = int(post_like_match.group(1))
            conn = get_db()
            try:
                exists_post = conn.execute("SELECT 1 FROM teacher_posts WHERE id = ?", (post_id,)).fetchone()
                if not exists_post:
                    return self.send_json(404, {"error": "Paylaşım bulunamadı."})
                deleted = conn.execute(
                    "DELETE FROM teacher_post_likes WHERE post_id = ? AND teacher_id = ?",
                    (post_id, sess["user_id"]),
                ).rowcount
                liked = False
                if not deleted:
                    conn.execute(
                        "INSERT INTO teacher_post_likes (post_id, teacher_id, created_at) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                        (post_id, sess["user_id"], datetime.now().isoformat()),
                    )
                    liked = True
                likes_count = conn.execute(
                    "SELECT COUNT(*) AS cnt FROM teacher_post_likes WHERE post_id = ?",
                    (post_id,),
                ).fetchone()["cnt"]
                conn.commit()
                return self.send_json(200, {"liked": liked, "likes_count": likes_count})
            finally:
                conn.close()

        post_comment_match = re.fullmatch(r"/api/teacher-posts/(\d+)/comments", path)
        if post_comment_match:
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Yorum yapmak için öğretmen girişi gerekli."})
            post_id = int(post_comment_match.group(1))
            content = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", str(data.get("content") or "")).strip()
            if not content or len(content) > 800:
                return self.send_json(400, {"error": "Yorum 1-800 karakter arasında olmalıdır."})
            now_iso = datetime.now().isoformat()
            conn = get_db()
            try:
                post_row = conn.execute("SELECT id, teacher_id FROM teacher_posts WHERE id = ?", (post_id,)).fetchone()
                if not post_row:
                    return self.send_json(404, {"error": "Paylaşım bulunamadı."})
                comment_row = conn.execute(
                    """INSERT INTO teacher_post_comments (post_id, teacher_id, content, created_at)
                       VALUES (?, ?, ?, ?) RETURNING id""",
                    (post_id, sess["user_id"], content, now_iso),
                ).fetchone()
                author = conn.execute(
                    """SELECT name, specialty,
                              CASE WHEN length(COALESCE(profile_image, '')) <= 280000 THEN COALESCE(profile_image, '') ELSE '' END AS profile_image
                       FROM users WHERE id = ?""",
                    (sess["user_id"],),
                ).fetchone()
                comments_count = conn.execute(
                    "SELECT COUNT(*) AS cnt FROM teacher_post_comments WHERE post_id = ?",
                    (post_id,),
                ).fetchone()["cnt"]
                conn.commit()
                return self.send_json(201, {
                    "message": "Yorum eklendi.",
                    "comments_count": comments_count,
                    "comment": {
                        "id": comment_row["id"],
                        "post_id": post_id,
                        "teacher_id": sess["user_id"],
                        "content": content,
                        "created_at": now_iso,
                        "author_name": author["name"] if author else sess["name"],
                        "author_specialty": author["specialty"] if author else "",
                        "author_image": author["profile_image"] if author else "",
                        "can_delete": True,
                    },
                })
            finally:
                conn.close()

        if path == "/api/teacher-messages":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            try:
                teacher_id = int(data.get("teacher_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Bir öğretmen seçin."})
            content = str(data.get("content") or "").strip()
            if teacher_id == sess["user_id"]:
                return self.send_json(400, {"error": "Kendinize mesaj gönderemezsiniz."})
            if not content or len(content) > 2000:
                return self.send_json(400, {"error": "Mesaj 1–2000 karakter arasında olmalıdır."})
            conn = None
            try:
                conn = get_db()
                teacher = conn.execute("SELECT id FROM users WHERE id = ? AND role = 'teacher' AND status = 'approved'", (teacher_id,)).fetchone()
                if not teacher:
                    conn.close()
                    return self.send_json(404, {"error": "Öğretmen bulunamadı."})
                created_at = datetime.now().isoformat()
                conn.execute("INSERT INTO direct_messages (sender_id, recipient_id, content, created_at) VALUES (?, ?, ?, ?)", (sess["user_id"], teacher_id, content, created_at))
                conn.commit()
            except Exception as error:
                if conn is not None:
                    try:
                        conn.rollback()
                    except Exception:
                        pass
                    try:
                        conn.close()
                    except Exception:
                        pass
                diagnostic = getattr(error, "diag", None)
                print(
                    "Teacher direct message save failed: "
                    f"type={type(error).__name__} "
                    f"sqlstate={getattr(error, 'sqlstate', None)} "
                    f"constraint={getattr(diagnostic, 'constraint_name', None)}"
                )
                return self.send_json(500, {"error": "Mesaj gönderilemedi. Lütfen tekrar deneyin."})
            conn.close()
            return self.send_json(201, {"message": "Mesaj gönderildi."})

        if path == "/api/teachers/follow":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            try:
                teacher_id = int(data.get("teacher_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Geçerli bir öğretmen seçin."})
            if teacher_id == sess["user_id"]:
                return self.send_json(400, {"error": "Kendinizi takip edemezsiniz."})
            conn = get_db()
            teacher = conn.execute("SELECT id FROM users WHERE id = ? AND role = 'teacher' AND status = 'approved'", (teacher_id,)).fetchone()
            if not teacher:
                conn.close()
                return self.send_json(404, {"error": "Öğretmen bulunamadı."})
            conn.execute(
                "INSERT INTO teacher_follows (follower_id, followed_id, created_at) VALUES (?, ?, ?) ON CONFLICT (follower_id, followed_id) DO NOTHING",
                (sess["user_id"], teacher_id, datetime.now().isoformat()),
            )
            conn.commit()
            conn.close()
            return self.send_json(200, {"is_following": True, "message": "Öğretmeni takip ediyorsunuz."})

        if path == "/api/teachers/friends":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            try:
                teacher_id = int(data.get("teacher_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Geçerli bir öğretmen seçin."})
            if teacher_id == sess["user_id"]:
                return self.send_json(400, {"error": "Kendinize arkadaşlık isteği gönderemezsiniz."})
            conn = get_db()
            teacher = conn.execute("SELECT id FROM users WHERE id = ? AND role = 'teacher' AND status = 'approved'", (teacher_id,)).fetchone()
            if not teacher:
                conn.close()
                return self.send_json(404, {"error": "Öğretmen bulunamadı."})
            now = datetime.now().isoformat()
            reverse = conn.execute("SELECT status FROM teacher_friendships WHERE requester_id = ? AND recipient_id = ?", (teacher_id, sess["user_id"])).fetchone()
            own = conn.execute("SELECT status FROM teacher_friendships WHERE requester_id = ? AND recipient_id = ?", (sess["user_id"], teacher_id)).fetchone()
            if reverse and reverse["status"] == "pending":
                conn.execute("UPDATE teacher_friendships SET status = 'accepted', updated_at = ? WHERE requester_id = ? AND recipient_id = ?", (now, teacher_id, sess["user_id"]))
                status, message = "friends", "Gelen arkadaşlık isteği kabul edildi."
            elif own and own["status"] == "accepted" or reverse and reverse["status"] == "accepted":
                status, message = "friends", "Zaten arkadaşsınız."
            elif own:
                status, message = "pending_sent", "Arkadaşlık isteğiniz zaten gönderilmiş."
            else:
                conn.execute("INSERT INTO teacher_friendships (requester_id, recipient_id, status, created_at, updated_at) VALUES (?, ?, 'pending', ?, ?)", (sess["user_id"], teacher_id, now, now))
                status, message = "pending_sent", "Arkadaşlık isteği gönderildi."
            conn.commit()
            conn.close()
            return self.send_json(200, {"friendship_status": status, "message": message})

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

        if path == "/api/parent-meetings":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            meeting_at = (data.get("meeting_at") or "").strip()
            contact_name = (data.get("contact_name") or "").strip()
            notes = (data.get("notes") or "").strip()
            student_id = data.get("student_id") or None
            try:
                datetime.fromisoformat(meeting_at)
                if student_id is not None:
                    student_id = int(student_id)
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Geçerli bir görüşme tarihi girin."})
            if not contact_name or len(contact_name) > 120 or not notes or len(notes) > 5000:
                return self.send_json(400, {"error": "Veli adı (en fazla 120) ve görüşme notu (en fazla 5000 karakter) zorunludur."})
            try:
                cipher = get_parent_notes_cipher()
                encrypted_payload = cipher.encrypt(json.dumps({"contact_name": contact_name, "notes": notes}, ensure_ascii=False).encode("utf-8")).decode("ascii")
            except (ValueError, ImportError):
                return self.send_json(503, {"error": "Şifreli notlar henüz yapılandırılmadı."})
            conn = get_db()
            if student_id is not None and not conn.execute("SELECT id FROM students WHERE id = ? AND teacher_id = ?", (student_id, sess["user_id"])).fetchone():
                conn.close()
                return self.send_json(404, {"error": "Öğrenci bulunamadı."})
            now = datetime.now().isoformat()
            conn.execute("INSERT INTO parent_meeting_notes (teacher_id, student_id, meeting_at, encrypted_payload, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)", (sess["user_id"], student_id, meeting_at, encrypted_payload, now, now))
            conn.commit()
            conn.close()
            return self.send_json(201, {"message": "Veli görüşme notu şifrelenerek kaydedildi."})

        if path == "/api/attendance":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            student_id = data.get("student_id")
            attendance_date = (data.get("date") or "").strip()
            status = data.get("status")
            try:
                student_id = int(student_id)
                date.fromisoformat(attendance_date)
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Öğrenci veya tarih geçersiz."})
            if status not in ("present", "absent", "excused"):
                return self.send_json(400, {"error": "Yoklama durumu geçersiz."})
            conn = get_db()
            student = conn.execute("SELECT id FROM students WHERE id = ? AND teacher_id = ?", (student_id, sess["user_id"])).fetchone()
            if not student:
                conn.close()
                return self.send_json(404, {"error": "Öğrenci bulunamadı."})
            conn.execute("INSERT INTO attendance_records (teacher_id, student_id, attendance_date, status, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (student_id, attendance_date) DO UPDATE SET status = EXCLUDED.status, updated_at = EXCLUDED.updated_at", (sess["user_id"], student_id, attendance_date, status, datetime.now().isoformat()))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Yoklama kaydedildi."})

        if path == "/api/attendance/bulk":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            try:
                class_id = int(data.get("class_id"))
                attendance_date = (data.get("date") or "").strip()
                date.fromisoformat(attendance_date)
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Sınıf veya yoklama tarihi geçersiz."})
            records = data.get("records")
            if not isinstance(records, list) or len(records) > 2000:
                return self.send_json(400, {"error": "Yoklama öğrenci listesi geçersiz."})
            if any(not isinstance(item, dict) or item.get("status") not in ("present", "absent", "excused") for item in records):
                return self.send_json(400, {"error": "Her öğrenci için geçerli yoklama durumu seçin."})
            try:
                student_ids = [int(item.get("student_id")) for item in records]
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Yoklama öğrenci listesi geçersiz."})
            if len(set(student_ids)) != len(student_ids):
                return self.send_json(400, {"error": "Yoklama listesinde yinelenen öğrenci var."})
            conn = get_db()
            class_row = conn.execute("SELECT id FROM classes WHERE id = ? AND teacher_id = ?", (class_id, sess["user_id"])).fetchone()
            if not class_row:
                conn.close()
                return self.send_json(404, {"error": "Sınıf bulunamadı."})
            if student_ids:
                placeholders = ",".join("?" for _ in student_ids)
                valid_rows = conn.execute(
                    f"SELECT id FROM students WHERE teacher_id = ? AND class_id = ? AND id IN ({placeholders})",
                    (sess["user_id"], class_id, *student_ids),
                ).fetchall()
                if len(valid_rows) != len(student_ids):
                    conn.close()
                    return self.send_json(400, {"error": "Yoklama listesinde bu sınıfa ait olmayan öğrenci var."})
            now = datetime.now().isoformat()
            for item in records:
                conn.execute(
                    "INSERT INTO attendance_records (teacher_id, student_id, attendance_date, status, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (student_id, attendance_date) DO UPDATE SET status = EXCLUDED.status, updated_at = EXCLUDED.updated_at",
                    (sess["user_id"], int(item["student_id"]), attendance_date, item["status"], now),
                )
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Sınıf yoklaması kaydedildi.", "saved": len(records)})

        if path == "/api/homework":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            title = (data.get("title") or "").strip()
            try:
                class_id = int(data.get("class_id"))
                due_date = (data.get("due_date") or "").strip()
                date.fromisoformat(due_date)
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Sınıf ve geçerli teslim tarihi seçin."})
            if not title or len(title) > 160:
                return self.send_json(400, {"error": "Ödev adı 1-160 karakter olmalıdır."})
            conn = get_db()
            class_row = conn.execute("SELECT id FROM classes WHERE id = ? AND teacher_id = ?", (class_id, sess["user_id"])).fetchone()
            if not class_row:
                conn.close()
                return self.send_json(404, {"error": "Sınıf bulunamadı."})
            homework = conn.execute("INSERT INTO homework_assignments (teacher_id, class_id, title, due_date, created_at) VALUES (?, ?, ?, ?, ?) RETURNING id", (sess["user_id"], class_id, title, due_date, datetime.now().isoformat())).fetchone()
            conn.commit()
            conn.close()
            return self.send_json(201, {"message": "Ödev eklendi.", "id": homework["id"]})

        if path == "/api/homework-check":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            try:
                assignment_id = int(data.get("assignment_id"))
                student_id = int(data.get("student_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Ödev veya öğrenci seçimi geçersiz."})
            completed = data.get("completed") is True
            conn = get_db()
            valid = conn.execute("""SELECT h.id FROM homework_assignments h JOIN students s ON s.class_id = h.class_id
                WHERE h.id = ? AND h.teacher_id = ? AND s.id = ? AND s.teacher_id = ?""", (assignment_id, sess["user_id"], student_id, sess["user_id"])).fetchone()
            if not valid:
                conn.close()
                return self.send_json(404, {"error": "Ödev veya öğrenci bulunamadı."})
            conn.execute("INSERT INTO homework_checks (teacher_id, assignment_id, student_id, completed, updated_at) VALUES (?, ?, ?, ?, ?) ON CONFLICT (assignment_id, student_id) DO UPDATE SET completed = EXCLUDED.completed, updated_at = EXCLUDED.updated_at", (sess["user_id"], assignment_id, student_id, completed, datetime.now().isoformat()))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Ödev durumu kaydedildi."})

        if path == "/api/classes/import":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Excel aktarımı için öğretmen yetkisi gerekli."})
            imported_classes = data.get("classes") if isinstance(data, dict) else None
            if not isinstance(imported_classes, list) or not imported_classes:
                return self.send_json(400, {"error": "Aktarılacak sınıf bulunamadı."})
            if len(imported_classes) > 200:
                return self.send_json(400, {"error": "Tek dosyada en fazla 200 sınıf aktarabilirsiniz."})

            normalized_classes = []
            total_students = 0
            for item in imported_classes:
                if not isinstance(item, dict):
                    return self.send_json(400, {"error": "Excel sınıf verilerinin biçimi geçersiz."})
                name = re.sub(r"\s+", " ", str(item.get("name") or "").strip())
                grade = re.sub(r"\s+", " ", str(item.get("grade") or "").strip())
                students = item.get("students", [])
                if not name or len(name) > 120 or len(grade) > 40:
                    return self.send_json(400, {"error": "Sınıf adı zorunlu ve en fazla 120; kademe/şube en fazla 40 karakter olabilir."})
                if not isinstance(students, list):
                    return self.send_json(400, {"error": f"{name} sınıfındaki öğrenci listesi geçersiz."})
                normalized_students = []
                for student in students:
                    if not isinstance(student, dict):
                        return self.send_json(400, {"error": f"{name} sınıfındaki öğrenci bilgileri geçersiz."})
                    student_name = re.sub(r"\s+", " ", str(student.get("name") or "").strip())
                    student_number = str(student.get("student_number") or "").strip()
                    if not student_name or len(student_name) > 120 or len(student_number) > 30:
                        return self.send_json(400, {"error": f"{name} sınıfındaki öğrenci adı zorunlu (en fazla 120 karakter), okul numarası en fazla 30 karakter olabilir."})
                    normalized_students.append({"name": student_name, "student_number": student_number})
                total_students += len(normalized_students)
                if total_students > 5000:
                    return self.send_json(400, {"error": "Tek dosyada en fazla 5.000 öğrenci aktarabilirsiniz."})
                normalized_classes.append({"name": name, "grade": grade, "students": normalized_students})

            def import_key(value):
                return re.sub(r"\s+", " ", str(value or "").strip()).casefold()

            conn = get_db()
            classes_created = 0
            classes_reused = 0
            students_created = 0
            students_skipped = 0
            class_ids = {}
            student_keys_by_class = {}
            try:
                existing_classes = conn.execute(
                    "SELECT id, name, grade FROM classes WHERE teacher_id = ?",
                    (sess["user_id"],),
                ).fetchall()
                for row in existing_classes:
                    class_ids[(import_key(row["name"]), import_key(row["grade"]))] = row["id"]

                for item in normalized_classes:
                    class_key = (import_key(item["name"]), import_key(item["grade"]))
                    class_id = class_ids.get(class_key)
                    if class_id is None:
                        created = conn.execute(
                            "INSERT INTO classes (teacher_id, name, grade, created_at) VALUES (?, ?, ?, ?) RETURNING id",
                            (sess["user_id"], item["name"], item["grade"], datetime.now().isoformat()),
                        ).fetchone()
                        class_id = created["id"]
                        class_ids[class_key] = class_id
                        classes_created += 1
                    else:
                        classes_reused += 1

                    if class_id not in student_keys_by_class:
                        student_keys_by_class[class_id] = set()
                        saved_students = conn.execute(
                            "SELECT name, student_number FROM students WHERE teacher_id = ? AND class_id = ?",
                            (sess["user_id"], class_id),
                        ).fetchall()
                        for saved in saved_students:
                            saved_number = import_key(saved["student_number"])
                            student_keys_by_class[class_id].add(("number", saved_number) if saved_number else ("name", import_key(saved["name"])))

                    for student in item["students"]:
                        number_key = import_key(student["student_number"])
                        student_key = ("number", number_key) if number_key else ("name", import_key(student["name"]))
                        if student_key in student_keys_by_class[class_id]:
                            students_skipped += 1
                            continue
                        conn.execute(
                            "INSERT INTO students (teacher_id, class_id, name, student_number, notes, created_at) VALUES (?, ?, ?, ?, '', ?)",
                            (sess["user_id"], class_id, student["name"], student["student_number"], datetime.now().isoformat()),
                        )
                        student_keys_by_class[class_id].add(student_key)
                        students_created += 1
                conn.commit()
            except Exception:
                conn.close()
                raise
            conn.close()
            log_audit(
                sess["user_id"], sess["email"], "CLASS_STUDENT_EXCEL_IMPORT",
                f"Sınıf: {classes_created} oluşturuldu, {classes_reused} kullanıldı; öğrenci: {students_created} eklendi, {students_skipped} atlandı",
                ip,
            )
            return self.send_json(201, {
                "message": "Excel aktarımı tamamlandı.",
                "classes_created": classes_created,
                "classes_reused": classes_reused,
                "students_created": students_created,
                "students_skipped": students_skipped,
            })

        if path == "/api/class-plans/import":
            rows = data.get("rows")
            if not isinstance(rows, list) or not rows:
                return self.send_json(400, {"error": "İçe aktarılacak plan satırı bulunamadı."})
            if len(rows) > 3000:
                return self.send_json(400, {"error": "Tek seferde en fazla 3000 plan satırı yüklenebilir."})
            replace_all = bool(data.get("replace_all", True))
            now_iso = datetime.now().isoformat()
            cleaned = []
            class_keys = set()
            for r in rows:
                if not isinstance(r, dict):
                    continue
                class_name = str(r.get("class_name") or "").strip()[:120]
                class_key = str(r.get("class_key") or class_name).strip().lower()[:120]
                if not class_name or not class_key:
                    continue
                try:
                    week_no = int(r.get("week_no") or 0)
                except (TypeError, ValueError):
                    week_no = 0
                try:
                    lesson_hours = int(r.get("lesson_hours") or 0)
                except (TypeError, ValueError):
                    lesson_hours = 0
                class_keys.add(class_key)
                cleaned.append((
                    sess["user_id"],
                    class_key,
                    class_name,
                    str(r.get("month_name") or "").strip()[:40],
                    week_no,
                    str(r.get("lesson_date") or "").strip()[:30],
                    lesson_hours,
                    str(r.get("module_name") or "").strip()[:240],
                    str(r.get("topic") or "").strip()[:400],
                    str(r.get("outcome") or "").strip()[:1000],
                    str(r.get("activity") or "").strip()[:1500],
                    str(r.get("materials") or "").strip()[:600],
                    str(r.get("assessment") or "").strip()[:600],
                    str(r.get("special_days") or "").strip()[:400],
                    now_iso,
                ))
            if not cleaned:
                return self.send_json(400, {"error": "Geçerli yıllık plan satırı bulunamadı."})
            conn = get_db()
            try:
                if replace_all:
                    conn.execute("DELETE FROM class_annual_plans WHERE teacher_id = ?", (sess["user_id"],))
                else:
                    for ck in class_keys:
                        conn.execute("DELETE FROM class_annual_plans WHERE teacher_id = ? AND class_key = ?", (sess["user_id"], ck))
                for item in cleaned:
                    conn.execute(
                        """INSERT INTO class_annual_plans
                           (teacher_id, class_key, class_name, month_name, week_no, lesson_date, lesson_hours,
                            module_name, topic, outcome, activity, materials, assessment, special_days, created_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        item,
                    )
                conn.commit()
            finally:
                conn.close()
            return self.send_json(200, {"imported": len(cleaned), "classes": len(class_keys), "message": f"{len(class_keys)} sınıf için {len(cleaned)} haftalık plan satırı yüklendi."})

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

        if path == "/api/students/bulk":
            try:
                class_id = int(data.get("class_id"))
            except (TypeError, ValueError):
                return self.send_json(400, {"error": "Seçilen sınıf geçersiz."})
            items = data.get("students")
            if not isinstance(items, list) or not items:
                return self.send_json(400, {"error": "Eklenecek öğrenci bulunamadı."})
            if len(items) > 1000:
                return self.send_json(400, {"error": "Tek seferde en fazla 1.000 öğrenci ekleyebilirsiniz."})
            clean = []
            for item in items:
                if not isinstance(item, dict):
                    continue
                sname = re.sub(r"\s+", " ", str(item.get("name") or "").strip())
                snum = str(item.get("student_number") or "").strip()
                if not sname:
                    continue
                if len(sname) > 120 or len(snum) > 30:
                    return self.send_json(400, {"error": f"'{sname[:40]}' için ad en fazla 120, numara en fazla 30 karakter olabilir."})
                clean.append((sname, snum))
            if not clean:
                return self.send_json(400, {"error": "Eklenecek öğrenci bulunamadı."})
            conn = get_db()
            if not conn.execute("SELECT id FROM classes WHERE id = ? AND teacher_id = ?", (class_id, sess["user_id"])).fetchone():
                conn.close()
                return self.send_json(400, {"error": "Seçilen sınıf bulunamadı."})
            existing = set()
            for r in conn.execute("SELECT name, student_number FROM students WHERE class_id = ? AND teacher_id = ?", (class_id, sess["user_id"])).fetchall():
                existing.add((re.sub(r"\s+", " ", str(r["name"] or "").strip()).casefold(), str(r["student_number"] or "").strip()))
            added = 0
            skipped = 0
            now_iso = datetime.now().isoformat()
            for sname, snum in clean:
                key = (sname.casefold(), snum)
                if key in existing:
                    skipped += 1
                    continue
                existing.add(key)
                conn.execute(
                    "INSERT INTO students (teacher_id, class_id, name, student_number, notes, created_at) VALUES (?, ?, ?, ?, '', ?)",
                    (sess["user_id"], class_id, sname, snum, now_iso),
                )
                added += 1
            conn.commit()
            conn.close()
            log_audit(sess["user_id"], sess["email"], "STUDENT_BULK_CREATE", f"{added} öğrenci (Sınıf ID: {class_id})", ip)
            return self.send_json(201, {"message": f"{added} öğrenci eklendi." + (f" {skipped} tekrar eden kayıt atlandı." if skipped else ""), "added": added, "skipped": skipped})

        if path == "/api/events":
            title = (data.get("title") or "").strip()
            subtitle = (data.get("subtitle") or "").strip()
            event_date = (data.get("event_date") or "").strip() or None
            event_time = (data.get("event_time") or "").strip()
            website_url = (data.get("website_url") or "").strip()
            description = (data.get("description") or "").strip()
            class_id = data.get("class_id") or None
            if not title:
                return self.send_json(400, {"error": "Etkinlik başlığı zorunludur."})
            if event_date:
                try:
                    date.fromisoformat(event_date)
                except ValueError:
                    return self.send_json(400, {"error": "Etkinlik tarihi geçerli değil."})
            if website_url and (urlparse(website_url).scheme not in ("http", "https") or not urlparse(website_url).netloc):
                return self.send_json(400, {"error": "Web adresi http:// veya https:// ile başlamalıdır."})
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
                "INSERT INTO events (teacher_id, class_id, title, subtitle, description, event_date, event_time, website_url, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?) RETURNING id",
                (sess["user_id"], class_id, title, subtitle, description, event_date, event_time, website_url, now.isoformat()),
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

        if path == "/api/forum/topics":
            title = (data.get("title") or "").strip()
            content = (data.get("content") or "").strip()
            category = (data.get("category") or "Öğretmenler Odası").strip()
            tags = (data.get("tags") or "").strip()[:120]
            if not title or not content:
                return self.send_json(400, {"error": "Konu başlığı ve içeriği zorunludur."})
            if len(title) > 150:
                return self.send_json(400, {"error": "Başlık en fazla 150 karakter olabilir."})
            if len(content) > 3000:
                return self.send_json(400, {"error": "İçerik en fazla 3000 karakter olabilir."})
            now_str = datetime.now().isoformat()
            conn = get_db()
            row = conn.execute(
                "INSERT INTO forum_topics (teacher_id, title, content, category, tags, created_at) VALUES (?, ?, ?, ?, ?, ?) RETURNING id",
                (sess["user_id"], title, content, category, tags, now_str),
            ).fetchone()
            conn.commit()
            conn.close()
            return self.send_json(201, {"id": row["id"], "message": "Konu açıldı."})

        if path == "/api/forum/topics/like":
            topic_id = data.get("topic_id")
            if not topic_id or not str(topic_id).isdigit():
                return self.send_json(400, {"error": "Geçerli bir konu ID girin."})
            conn = None
            try:
                conn = get_db()
                topic = conn.execute(
                    "SELECT id FROM forum_topics WHERE id = ? FOR UPDATE",
                    (int(topic_id),),
                ).fetchone()
                if not topic:
                    conn.close()
                    return self.send_json(404, {"error": "Konu bulunamadı."})
                existing = conn.execute(
                    "SELECT 1 FROM forum_topic_likes WHERE topic_id = ? AND user_id = ?",
                    (int(topic_id), sess["user_id"]),
                ).fetchone()
                if existing:
                    conn.execute("DELETE FROM forum_topic_likes WHERE topic_id = ? AND user_id = ?", (int(topic_id), sess["user_id"]))
                    conn.execute("UPDATE forum_topics SET likes_count = GREATEST(0, likes_count - 1) WHERE id = ?", (int(topic_id),))
                    liked = False
                else:
                    conn.execute("INSERT INTO forum_topic_likes (topic_id, user_id) VALUES (?, ?)", (int(topic_id), sess["user_id"]))
                    conn.execute("UPDATE forum_topics SET likes_count = likes_count + 1 WHERE id = ?", (int(topic_id),))
                    liked = True
                row = conn.execute("SELECT likes_count FROM forum_topics WHERE id = ?", (int(topic_id),)).fetchone()
                conn.commit()
            except Exception as error:
                if conn is not None:
                    try:
                        conn.rollback()
                        conn.close()
                    except Exception:
                        pass
                diagnostic = getattr(error, "diag", None)
                print(
                    "Forum topic like failed: "
                    f"type={type(error).__name__} "
                    f"sqlstate={getattr(error, 'sqlstate', None)} "
                    f"constraint={getattr(diagnostic, 'constraint_name', None)}"
                )
                return self.send_json(500, {"error": "Beğeni kaydedilemedi. Lütfen tekrar deneyin."})
            conn.close()
            return self.send_json(200, {"liked": liked, "likes_count": row["likes_count"] if row else 0})

        if path == "/api/forum/replies/helpful":
            reply_id = data.get("reply_id")
            if not reply_id or not str(reply_id).isdigit():
                return self.send_json(400, {"error": "Geçerli bir yanıt ID girin."})
            conn = get_db()
            row = conn.execute(
                """SELECT r.id, r.is_helpful, t.teacher_id AS topic_author_id
                   FROM forum_replies r
                   JOIN forum_topics t ON t.id = r.topic_id
                   WHERE r.id = ?""",
                (int(reply_id),),
            ).fetchone()
            if not row:
                conn.close()
                return self.send_json(404, {"error": "Yanıt bulunamadı."})
            if row["topic_author_id"] != sess["user_id"] and sess["role"] != "admin":
                conn.close()
                return self.send_json(403, {"error": "Sadece konu sahibi faydalı yanıt işaretleyebilir."})
            new_val = not bool(row["is_helpful"])
            conn.execute("UPDATE forum_replies SET is_helpful = ? WHERE id = ?", (new_val, int(reply_id)))
            conn.commit()
            conn.close()
            return self.send_json(200, {"is_helpful": new_val})

        if path == "/api/forum/replies":
            if not isinstance(data, dict):
                return self.send_json(400, {"error": "Yanıt bilgileri geçersiz."})
            topic_id = data.get("topic_id")
            content = str(data.get("content") or "").strip()
            if not topic_id or not str(topic_id).isdigit():
                return self.send_json(400, {"error": "Geçerli bir konu ID girin."})
            if not content:
                return self.send_json(400, {"error": "Yanıt içeriği zorunludur."})
            if len(content) > 2000:
                return self.send_json(400, {"error": "Yanıt en fazla 2000 karakter olabilir."})
            conn = None
            try:
                # Include connection creation in the guarded section too. In
                # serverless deployments a connection failure here used to
                # escape to the generic handler before this route could return
                # a useful, route-specific response.
                conn = get_db()
                exists = conn.execute("SELECT id FROM forum_topics WHERE id = ?", (int(topic_id),)).fetchone()
                if not exists:
                    try:
                        conn.close()
                    except Exception:
                        pass
                    return self.send_json(404, {"error": "Konu bulunamadı."})
                now_str = datetime.now().isoformat()
                saved_reply = conn.execute(
                    "INSERT INTO forum_replies (topic_id, teacher_id, content, created_at) VALUES (?, ?, ?, ?) RETURNING id, created_at",
                    (int(topic_id), sess["user_id"], content, now_str),
                ).fetchone()
                conn.commit()
                reply = {
                    "id": saved_reply["id"],
                    "topic_id": int(topic_id),
                    "teacher_id": sess["user_id"],
                    "author_name": sess.get("name") or "Öğretmen",
                    "content": content,
                    "is_helpful": False,
                    "created_at": saved_reply["created_at"],
                }
            except Exception as error:
                if conn is not None:
                    try:
                        conn.rollback()
                    except Exception:
                        pass
                diagnostic = getattr(error, "diag", None)
                print(
                    "Forum reply save failed: "
                    f"type={type(error).__name__} "
                    f"sqlstate={getattr(error, 'sqlstate', None)} "
                    f"constraint={getattr(diagnostic, 'constraint_name', None)}"
                )
                if conn is not None:
                    try:
                        conn.close()
                    except Exception:
                        pass
                return self.send_json(500, {"error": "Yanıt kaydedilemedi. Lütfen yeniden deneyin."})
            try:
                conn.close()
            except Exception as close_error:
                # The reply is committed already; a cleanup error must not
                # turn a successful save into a generic HTTP 500 response.
                print(f"Forum reply connection cleanup failed: type={type(close_error).__name__}")
            return self.send_json(201, {"message": "Yanıt eklendi.", "reply": reply})

        if path == "/api/ai-material":
            if sess["role"] != "teacher":
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            kind = data.get("kind")
            grade = (data.get("grade") or "").strip()
            topic = (data.get("topic") or "").strip()
            duration = data.get("duration")
            if kind not in ("lesson_plan", "rubric", "quiz") or not grade or len(grade) > 40 or not topic or len(topic) > 300 or str(duration) not in ("30", "40", "60", "80"):
                return self.send_json(400, {"error": "Tür, sınıf düzeyi, konu ve geçerli süre girin."})
            conn = get_db()
            user = conn.execute("SELECT * FROM users WHERE id = ?", (sess["user_id"],)).fetchone()
            reset_user_limits_if_needed(conn, user)
            reservation = conn.execute("UPDATE users SET tokens_remaining = tokens_remaining - ? WHERE id = ? AND tokens_remaining >= ? RETURNING tokens_remaining", (AI_ANALYSIS_COST, sess["user_id"], AI_ANALYSIS_COST)).fetchone()
            if not reservation:
                conn.close()
                return self.send_json(403, {"error": f"Bu içerik için {AI_ANALYSIS_COST} token gerekir. Token bakiyeniz yetersiz."})
            conn.execute("INSERT INTO token_logs (user_id, amount, action, created_at) VALUES (?, ?, 'AI_MATERIAL', ?)", (sess["user_id"], -AI_ANALYSIS_COST, datetime.now().isoformat()))
            conn.commit()
            conn.close()
            result = generate_teacher_material(kind, grade, topic, duration)
            return self.send_json(200, {"result": result, "tokens_remaining": reservation["tokens_remaining"], "token_cost": AI_ANALYSIS_COST})

        if path == "/api/ai-analyze":
            topic = (data.get("topic") or "").strip()
            if not topic:
                return self.send_json(400, {"error": "Analiz konusu girin."})
            if len(topic) > 3000:
                return self.send_json(400, {"error": "Analiz konusu en fazla 3000 karakter olabilir."})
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

            analysis = generate_quick_analysis(topic)

            conn = get_db()
            balance = conn.execute("SELECT tokens_remaining FROM users WHERE id = ?", (sess["user_id"],)).fetchone()["tokens_remaining"]
            conn.close()
            return self.send_json(200, {
                "analysis": analysis,
                "tokens_remaining": balance,
                "token_cost": AI_ANALYSIS_COST,
                "instant": True,
            })

        if path == "/api/moderator/user-action":
            if sess["role"] != "moderator":
                return self.send_json(403, {"error": "Moderatör yetkisi gerekli."})
            target_id = data.get("user_id")
            action = data.get("action")
            conn = get_db()
            if action == "approve":
                conn.execute("UPDATE users SET status = 'approved', email_verified = 1 WHERE id = ? AND role = 'teacher'", (target_id,))
            elif action == "passive":
                conn.execute("UPDATE users SET status = 'passive' WHERE id = ? AND role = 'teacher'", (target_id,))
            elif action == "reject":
                conn.execute("UPDATE users SET status = 'rejected' WHERE id = ? AND role = 'teacher'", (target_id,))
            else:
                conn.close()
                return self.send_json(400, {"error": "Moderatör işlemi desteklenmiyor."})
            conn.commit()
            conn.close()
            log_audit(sess["user_id"], sess["email"], f"MODERATOR_{action.upper()}", f"Hedef Kullanıcı ID: {target_id}", ip)
            return self.send_json(200, {"message": "Başvuru işlemi tamamlandı."})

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
                conn.execute("DELETE FROM users WHERE id = ? AND role IN ('teacher', 'moderator')", (target_id,))
            elif action == "add_tokens":
                amount = int(data.get("amount", 0))
                conn.execute("UPDATE users SET tokens_remaining = GREATEST(0, tokens_remaining + ?) WHERE id = ?", (amount, target_id))
                conn.execute(
                    "INSERT INTO token_logs (user_id, amount, action, created_at) VALUES (?, ?, 'ADMIN_ADJUSTMENT', ?)",
                    (target_id, amount, datetime.now().isoformat()),
                )
            elif action == "make_moderator":
                conn.execute("UPDATE users SET role = 'moderator' WHERE id = ? AND role = 'teacher' AND status = 'approved'", (target_id,))
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (target_id,))
            elif action == "make_teacher":
                conn.execute("UPDATE users SET role = 'teacher' WHERE id = ? AND role = 'moderator'", (target_id,))
                conn.execute("DELETE FROM sessions WHERE user_id = ?", (target_id,))
            else:
                conn.close()
                return self.send_json(400, {"error": "Yönetici işlemi desteklenmiyor."})
            conn.commit()
            conn.close()
            log_audit(sess["user_id"], sess["email"], f"ADMIN_{action.upper()}", f"Hedef Kullanıcı ID: {target_id}", ip)
            return self.send_json(200, {"message": "İşlem başarıyla uygulandı."})

        if path == "/api/admin/github-test":
            if sess["role"] != "admin":
                return self.send_json(403, {"error": "Yönetici yetkisi gerekli."})
            gh_token, gh_repo, gh_branch = _github_storage_config()
            if not gh_token:
                return self.send_json(400, {
                    "error": "GITHUB_TOKEN tanımlı değil. Vercel Environment Variables bölümüne Contents (Read & write) yetkili bir token ekleyin."
                })
            try:
                meta = json.loads(_github_api_request("GET", f"https://api.github.com/repos/{gh_repo}", gh_token).decode("utf-8"))
                can_push = bool((meta.get("permissions") or {}).get("push"))
                if not can_push:
                    return self.send_json(403, {
                        "error": f"{gh_repo} deposu okunabildi ancak yazma yetkisi yok. Token'a Contents: Read and write izni verin."
                    })
                _ensure_github_branch(gh_repo, gh_branch, gh_token)
                return self.send_json(200, {
                    "ok": True,
                    "repo": gh_repo,
                    "branch": gh_branch,
                    "private": bool(meta.get("private")),
                    "message": f"GitHub bağlantısı doğrulandı ({gh_repo} · dal: {gh_branch}). Grup görsel ve dosya yüklemeleri aktif.",
                })
            except HTTPError as err:
                err_msg = ""
                try:
                    err_msg = json.loads(err.read().decode("utf-8")).get("message") or ""
                except Exception:
                    pass
                return self.send_json(502, {"error": f"GitHub API hatası (HTTP {err.code}){f': {err_msg}' if err_msg else ''}"})
            except Exception as err:
                return self.send_json(502, {"error": str(err) or "GitHub bağlantısı test edilemedi."})

        if path == "/api/admin/backup":
            if sess["role"] != "admin":
                return self.send_json(403, {"error": "Yönetici yetkisi gerekli."})
            b_name = f"backup_{datetime.now().strftime('%Y%m%d_%H%M%S')}.json"
            b_path = os.path.join(BACKUP_DIR, b_name)
            conn = get_db()
            backup_data = {}
            for tbl in ("users", "classes", "students", "weekly_schedule", "weekly_program_settings", "weekly_program_rows", "attendance_records", "homework_assignments", "homework_checks", "parent_meeting_notes", "events", "calendar_notes", "user_links", "teacher_link_settings", "token_logs", "ai_logs", "audit_logs", "suggestion_messages", "teacher_ai_contents"):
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
        ip = self.client_address[0]
        sess = self.get_session()
        if not sess or not self.verify_csrf(sess):
            return self.send_json(401, {"error": "Yetkisiz işlem."})
        path = urlparse(self.path).path
        data = self.read_json_body()
        conn = get_db()

        if path == "/api/teacher-agenda":
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Ajandanızı yalnızca öğretmen hesabınız düzenleyebilir."})
            keys = ("programs", "projects", "events", "links", "files")
            agenda = data.get("agenda") if isinstance(data, dict) else None
            if (not isinstance(agenda, dict) or any(not isinstance(agenda.get(key, []), list) for key in keys) or
                    any(any(not isinstance(item, dict) for item in agenda.get(key, [])) for key in keys)):
                conn.close()
                return self.send_json(400, {"error": "Ajanda verisinin biçimi geçersiz."})
            payloads = {key: json.dumps(agenda.get(key, []), ensure_ascii=False, separators=(",", ":")) for key in keys}
            if sum(len(value) for value in payloads.values()) > 850_000 or any(len(agenda.get(key, [])) > 5000 for key in keys):
                conn.close()
                return self.send_json(413, {"error": "Ajanda kayıtları izin verilen boyutu aşıyor."})
            now = datetime.now().isoformat()
            row = conn.execute(
                """INSERT INTO teacher_agendas (teacher_id, programs_json, projects_json, events_json, links_json, files_json, revision, created_at, updated_at)
                   VALUES (?, ?, ?, ?, ?, ?, 1, ?, ?)
                   ON CONFLICT (teacher_id) DO UPDATE SET
                     programs_json = EXCLUDED.programs_json,
                     projects_json = EXCLUDED.projects_json,
                     events_json = EXCLUDED.events_json,
                     links_json = EXCLUDED.links_json,
                     files_json = EXCLUDED.files_json,
                     revision = teacher_agendas.revision + 1,
                     updated_at = EXCLUDED.updated_at
                   RETURNING revision""",
                (sess["user_id"], payloads["programs"], payloads["projects"], payloads["events"], payloads["links"], payloads["files"], now, now),
            ).fetchone()
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Ajandanız kaydedildi.", "revision": row["revision"]})

        group_pref_match = re.fullmatch(r"/api/teacher-groups/(\d+)/preferences", path)
        if group_pref_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            group_id = int(group_pref_match.group(1))
            auto_sync = bool(data.get("auto_sync_events", True))
            updated = conn.execute(
                "UPDATE teacher_group_members SET auto_sync_events = ? WHERE group_id = ? AND teacher_id = ?",
                (auto_sync, group_id, sess["user_id"]),
            ).rowcount
            if not updated:
                conn.close()
                return self.send_json(404, {"error": "Grup üyeliği bulunamadı."})
            conn.commit()
            conn.close()
            return self.send_json(200, {
                "auto_sync_events": auto_sync,
                "message": "Grup etkinlikleri takviminize otomatik eklenecek." if auto_sync else "Otomatik takvim eşitleme kapatıldı.",
            })

        group_update_match = re.fullmatch(r"/api/teacher-groups/(\d+)", path)
        if group_update_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            group_id = int(group_update_match.group(1))
            membership = _get_group_membership(conn, group_id, sess["user_id"])
            if not membership or not membership["is_admin"]:
                conn.close()
                return self.send_json(403, {"error": "Grup bilgilerini veya resmini yalnızca grup yöneticileri güncelleyebilir."})
            new_name = str(data.get("name") if "name" in data else membership["name"]).strip()
            new_desc = str(data.get("description") if "description" in data else membership["description"]).strip()
            if not new_name or len(new_name) > 80 or len(new_desc) > 300:
                conn.close()
                return self.send_json(400, {"error": "Grup adı 1–80, açıklama en fazla 300 karakter olmalıdır."})
            new_image = membership["group_image"]
            if "group_image" in data:
                try:
                    new_image = _validate_image_data_url(data.get("group_image") or "")
                except ValueError as exc:
                    conn.close()
                    return self.send_json(400, {"error": str(exc)})
            conn.execute(
                "UPDATE teacher_groups SET name = ?, description = ?, group_image = ? WHERE id = ?",
                (new_name, new_desc, new_image, group_id),
            )
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Grup bilgileri güncellendi.", "group_image": new_image})

        group_role_match = re.fullmatch(r"/api/teacher-groups/(\d+)/members/(\d+)", path)
        if group_role_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            group_id, target_id = map(int, group_role_match.groups())
            new_role = str(data.get("role") or "").strip()
            if new_role not in ("admin", "member"):
                conn.close()
                return self.send_json(400, {"error": "Geçersiz grup rolü."})
            membership = _get_group_membership(conn, group_id, sess["user_id"])
            if not membership or not membership["is_admin"]:
                conn.close()
                return self.send_json(403, {"error": "Üye yetkilerini yalnızca grup yöneticileri değiştirebilir."})
            if target_id == membership["owner_id"] and new_role != "admin":
                conn.close()
                return self.send_json(400, {"error": "Grup kurucusunun yöneticiliği alınamaz."})
            updated = conn.execute(
                "UPDATE teacher_group_members SET role = ? WHERE group_id = ? AND teacher_id = ?",
                (new_role, group_id, target_id),
            ).rowcount
            if not updated:
                conn.close()
                return self.send_json(404, {"error": "Üye bu grupta bulunamadı."})
            conn.commit()
            conn.close()
            return self.send_json(200, {
                "message": "Üye grup yöneticisi yapıldı." if new_role == "admin" else "Üyenin grup yöneticiliği kaldırıldı.",
            })

        ai_content_match = re.fullmatch(r"/api/my-ai-contents/(\d+)", path)
        if ai_content_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "AI içeriklerinizi öğretmen hesabı düzenleyebilir."})
            try:
                title = str(data.get("title") or "").strip()
                url = str(data.get("url") or "").strip()
                description = str(data.get("description") or "").strip()
                parsed_url = urlparse(url)
            except (AttributeError, TypeError):
                conn.close()
                return self.send_json(400, {"error": "AI içerik bilgileri geçersiz."})
            if not 3 <= len(title) <= 160 or len(url) > 2048 or parsed_url.scheme not in ("http", "https") or not parsed_url.netloc or len(description) > 1000:
                conn.close()
                return self.send_json(400, {"error": "Başlık, geçerli http/https adresi ve en fazla 1000 karakterlik açıklama girin."})
            updated = conn.execute(
                "UPDATE teacher_ai_contents SET title = ?, url = ?, description = ? WHERE id = ? AND teacher_id = ? RETURNING id",
                (title, url, description, int(ai_content_match.group(1)), sess["user_id"]),
            ).fetchone()
            if not updated:
                conn.close()
                return self.send_json(404, {"error": "AI içerik kaydı bulunamadı."})
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "AI içerik kaydı güncellendi."})

        friend_action_match = re.fullmatch(r"/api/teachers/friends/(\d+)", path)
        if friend_action_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            teacher_id = int(friend_action_match.group(1))
            action = data.get("action")
            if action not in ("accept", "decline"):
                conn.close()
                return self.send_json(400, {"error": "Geçerli bir istek işlemi seçin."})
            incoming = conn.execute("SELECT 1 FROM teacher_friendships WHERE requester_id = ? AND recipient_id = ? AND status = 'pending'", (teacher_id, sess["user_id"])).fetchone()
            if not incoming:
                conn.close()
                return self.send_json(404, {"error": "Bekleyen arkadaşlık isteği bulunamadı."})
            if action == "accept":
                conn.execute("UPDATE teacher_friendships SET status = 'accepted', updated_at = ? WHERE requester_id = ? AND recipient_id = ?", (datetime.now().isoformat(), teacher_id, sess["user_id"]))
            else:
                conn.execute("DELETE FROM teacher_friendships WHERE requester_id = ? AND recipient_id = ?", (teacher_id, sess["user_id"]))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Arkadaşlık isteği kabul edildi." if action == "accept" else "Arkadaşlık isteği reddedildi."})

        if path.startswith("/api/parent-meetings/"):
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            meeting_id = path.rsplit("/", 1)[-1]
            if not meeting_id.isdigit():
                conn.close()
                return self.send_json(400, {"error": "Görüşme kaydı geçersiz."})
            try:
                datetime.fromisoformat((data.get("meeting_at") or "").strip())
                contact_name = (data.get("contact_name") or "").strip()
                notes = (data.get("notes") or "").strip()
                student_id = data.get("student_id") or None
                if student_id is not None:
                    student_id = int(student_id)
                if not contact_name or len(contact_name) > 120 or not notes or len(notes) > 5000:
                    raise ValueError
                cipher = get_parent_notes_cipher()
                encrypted_payload = cipher.encrypt(json.dumps({"contact_name": contact_name, "notes": notes}, ensure_ascii=False).encode("utf-8")).decode("ascii")
            except (TypeError, ValueError, ImportError):
                conn.close()
                return self.send_json(400, {"error": "Tarih, veli adı, not ve şifreleme anahtarını kontrol edin."})
            if student_id is not None and not conn.execute("SELECT id FROM students WHERE id = ? AND teacher_id = ?", (student_id, sess["user_id"])).fetchone():
                conn.close()
                return self.send_json(404, {"error": "Öğrenci bulunamadı."})
            updated = conn.execute("UPDATE parent_meeting_notes SET student_id = ?, meeting_at = ?, encrypted_payload = ?, updated_at = ? WHERE id = ? AND teacher_id = ?", (student_id, data["meeting_at"], encrypted_payload, datetime.now().isoformat(), meeting_id, sess["user_id"]))
            conn.commit()
            conn.close()
            if updated.rowcount == 0:
                return self.send_json(404, {"error": "Görüşme kaydı bulunamadı."})
            return self.send_json(200, {"message": "Görüşme notu güncellendi."})

        class_update_match = re.fullmatch(r"/api/classes/(\d+)", path)
        if class_update_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            name = str(data.get("name") or "").strip()
            grade = str(data.get("grade") or "").strip()
            if not name or len(name) > 120 or len(grade) > 120:
                conn.close()
                return self.send_json(400, {"error": "Sınıf adı zorunludur; alanlar en fazla 120 karakter olabilir."})
            updated = conn.execute(
                "UPDATE classes SET name = ?, grade = ? WHERE id = ? AND teacher_id = ? RETURNING id",
                (name, grade, int(class_update_match.group(1)), sess["user_id"]),
            ).fetchone()
            if updated:
                conn.commit()
            conn.close()
            if not updated:
                return self.send_json(404, {"error": "Sınıf bulunamadı."})
            return self.send_json(200, {"message": "Sınıf bilgileri güncellendi."})

        if path == "/api/weekly-program/classes":
            if not sess or sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            transfers = data.get("transfers", []) if isinstance(data, dict) else []
            if not isinstance(transfers, list) or len(transfers) > 2000:
                conn.close()
                return self.send_json(400, {"error": "Öğrenci taşıma listesi geçersiz."})
            saved_groups = [row["group_name"] for row in conn.execute(
                "SELECT group_name FROM weekly_program_rows WHERE teacher_id = ? AND group_name <> '' ORDER BY sort_order, id",
                (sess["user_id"],),
            ).fetchall()]
            def normalize_group(value):
                return re.sub(r"[^0-9a-zğüşöçıİĞÜŞÖÇ]+", "", str(value or "").casefold())
            group_names = []
            seen_group_names = set()
            for group_name in saved_groups:
                key = normalize_group(group_name)
                if key and key not in seen_group_names:
                    seen_group_names.add(key)
                    group_names.append(group_name)
            class_rows = [dict(row) for row in conn.execute(
                "SELECT id, name FROM classes WHERE teacher_id = ? ORDER BY id",
                (sess["user_id"],),
            ).fetchall()]
            target_ids = {}
            classes_created = 0
            for group_name in group_names:
                key = normalize_group(group_name)
                existing = next((row for row in class_rows if normalize_group(row["name"]) == key), None)
                if existing:
                    target_ids[key] = existing["id"]
                else:
                    created = conn.execute(
                        "INSERT INTO classes (teacher_id, name, grade, created_at) VALUES (?, ?, '', ?) RETURNING id",
                        (sess["user_id"], group_name, datetime.now().isoformat()),
                    ).fetchone()
                    target_ids[key] = created["id"]
                    classes_created += 1
            normalized_transfers = []
            seen_student_ids = set()
            try:
                for transfer in transfers:
                    if not isinstance(transfer, dict):
                        raise ValueError
                    student_id = int(transfer.get("student_id"))
                    group_key = normalize_group(transfer.get("group_name"))
                    if student_id in seen_student_ids or group_key not in target_ids:
                        raise ValueError
                    seen_student_ids.add(student_id)
                    normalized_transfers.append((student_id, target_ids[group_key]))
            except (TypeError, ValueError):
                conn.rollback()
                conn.close()
                return self.send_json(400, {"error": "Taşıma listesinde geçersiz veya yinelenen öğrenci ya da hedef sınıf var."})
            students_moved = 0
            for student_id, target_class_id in normalized_transfers:
                student = conn.execute(
                    "SELECT id, class_id FROM students WHERE id = ? AND teacher_id = ?",
                    (student_id, sess["user_id"]),
                ).fetchone()
                if not student:
                    conn.rollback()
                    conn.close()
                    return self.send_json(404, {"error": "Taşınacak öğrencilerden biri bulunamadı."})
                if int(student["class_id"]) != int(target_class_id):
                    conn.execute(
                        "UPDATE students SET class_id = ? WHERE id = ? AND teacher_id = ?",
                        (target_class_id, student_id, sess["user_id"]),
                    )
                    students_moved += 1
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Program sınıfları eşitlendi.", "classes_created": classes_created, "students_moved": students_moved})

        if path == "/api/weekly-program":
            if not sess or sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            rows = data.get("rows") if isinstance(data, dict) else None
            academic_year = str(data.get("academic_year") or "").strip() if isinstance(data, dict) else ""
            valid_days = {"Pazartesi", "Salı", "Çarşamba", "Perşembe", "Cuma", "Cumartesi", "Pazar"}
            if not isinstance(rows, list) or len(rows) > 200 or not academic_year or len(academic_year) > 20:
                conn.close()
                return self.send_json(400, {"error": "Eğitim öğretim yılı veya ders programı verisi geçersiz."})
            normalized_rows = []
            try:
                for row in rows:
                    if not isinstance(row, dict):
                        raise ValueError
                    weekday = str(row.get("weekday") or "").strip()
                    group_name = str(row.get("group_name") or "").strip()
                    program_name = str(row.get("program_name") or "").strip()
                    lesson_times = str(row.get("lesson_times") or "").strip()
                    status = str(row.get("status") or "").strip()
                    weekly_value = float(row.get("weekly_hours") or 0)
                    annual_value = float(row.get("annual_plan_hours") or 0)
                    days_value = float(row.get("lesson_days") or 0)
                    if not weekly_value.is_integer() or not annual_value.is_integer() or not days_value.is_integer():
                        raise ValueError
                    weekly_hours = int(weekly_value)
                    annual_plan_hours = int(annual_value)
                    lesson_days = int(days_value)
                    if (weekday not in valid_days or len(group_name) > 120 or len(program_name) > 120 or
                            len(lesson_times) > 120 or len(status) > 500 or
                            weekly_hours not in range(41) or annual_plan_hours not in range(2001) or lesson_days not in range(366)):
                        raise ValueError
                    normalized_rows.append((weekday, group_name, program_name, lesson_times, weekly_hours, annual_plan_hours, lesson_days, status))
            except (TypeError, ValueError):
                conn.close()
                return self.send_json(400, {"error": "Gün, metin alanları ve saat toplamlarını kontrol edin."})
            try:
                conn.execute("DELETE FROM weekly_program_rows WHERE teacher_id = ?", (sess["user_id"],))
                for order, row in enumerate(normalized_rows):
                    conn.execute(
                        """INSERT INTO weekly_program_rows
                           (teacher_id, weekday, group_name, program_name, lesson_times, weekly_hours,
                            annual_plan_hours, lesson_days, status, sort_order, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)""",
                        (sess["user_id"], *row, order, datetime.now().isoformat()),
                    )
                conn.execute(
                    """INSERT INTO weekly_program_settings (teacher_id, academic_year, updated_at)
                       VALUES (?, ?, ?) ON CONFLICT (teacher_id)
                       DO UPDATE SET academic_year = EXCLUDED.academic_year, updated_at = EXCLUDED.updated_at""",
                    (sess["user_id"], academic_year, datetime.now().isoformat()),
                )
                conn.commit()
            except Exception:
                conn.rollback()
                conn.close()
                return self.send_json(500, {"error": "Ders programı kaydedilemedi."})
            conn.close()
            return self.send_json(200, {"message": "Haftalık ders programı kaydedildi."})

        if path == "/api/schedule":
            if not sess or sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            entries = data.get("entries") if isinstance(data, dict) else None
            if not isinstance(entries, list) or len(entries) > 50:
                conn.close()
                return self.send_json(400, {"error": "Ders programı verisi geçersiz."})
            try:
                for entry in entries:
                    weekday = int(entry.get("weekday"))
                    period = int(entry.get("period"))
                    entry_type = entry.get("entry_type", "lesson")
                    details = (entry.get("details") or "").strip()
                    if weekday not in range(5) or period not in range(1, 11) or entry_type not in ("lesson", "free", "duty") or len(details) > 100:
                        raise ValueError
                    conn.execute(
                        """INSERT INTO weekly_schedule (teacher_id, weekday, period, entry_type, details, updated_at)
                           VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT (teacher_id, weekday, period)
                           DO UPDATE SET entry_type = EXCLUDED.entry_type, details = EXCLUDED.details, updated_at = EXCLUDED.updated_at""",
                        (sess["user_id"], weekday, period, entry_type, details, datetime.now().isoformat()),
                    )
                conn.commit()
            except (TypeError, ValueError):
                conn.close()
                return self.send_json(400, {"error": "Programda 5 gün, en fazla 10 ders saati ve 100 karakter sınırı uygulanır."})
            conn.close()
            return self.send_json(200, {"message": "Haftalık ders programı kaydedildi."})

        if path == "/api/profile":
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Bu profil işlemi öğretmen hesaplarına açıktır."})
            name = (data.get("name") or "").strip()
            username = (data.get("username") or "").strip()
            email = (data.get("email") or "").strip().lower()
            specialty = (data.get("specialty") or "").strip()
            phone = (data.get("phone") or "").strip()
            institution = (data.get("institution") or "").strip()
            bio = re.sub(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]", "", str(data.get("bio") or "")).strip()
            profile_links_raw = data.get("profile_links")
            profile_image = data.get("profile_image") or ""
            new_password = data.get("new_password") or ""
            current_password = data.get("current_password") or ""
            if not name or len(name) > 120:
                conn.close()
                return self.send_json(400, {"error": "Ad soyad 1-120 karakter olmalıdır."})
            if not username or not re.fullmatch(r"[A-Za-z0-9._-]{1,64}", username):
                conn.close()
                return self.send_json(400, {"error": "Kullanıcı adı 1-64 karakter olmalı; boşluk, Türkçe karakter veya @ işareti içermemelidir."})
            if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", email):
                conn.close()
                return self.send_json(400, {"error": "Geçerli bir e-posta adresi girin."})
            if len(specialty) > 120 or len(phone) > 40 or len(institution) > 160:
                conn.close()
                return self.send_json(400, {"error": "Branş, telefon veya kurum bilgisi çok uzun."})
            if len(bio) > 400:
                conn.close()
                return self.send_json(400, {"error": "Biyografi en fazla 400 karakter olmalıdır."})
            cleaned_links, links_err = _clean_profile_links_input(profile_links_raw)
            if links_err:
                conn.close()
                return self.send_json(400, {"error": links_err})
            if profile_image:
                image_match = re.fullmatch(r"data:image/(png|jpeg|webp);base64,([A-Za-z0-9+/=]+)", profile_image)
                if not image_match or len(profile_image) > 1_500_000:
                    conn.close()
                    return self.send_json(400, {"error": "Profil fotoğrafı geçersiz veya çok büyük (en fazla 1 MB)."})
                try:
                    image_bytes = base64.b64decode(image_match.group(2), validate=True)
                except Exception:
                    conn.close()
                    return self.send_json(400, {"error": "Profil fotoğrafı çözümlenemedi."})
                if len(image_bytes) > 1_048_576:
                    conn.close()
                    return self.send_json(400, {"error": "Profil fotoğrafı 1 MB'tan küçük olmalıdır."})
                mime = image_match.group(1)
                valid_signature = (mime == "png" and image_bytes.startswith(b"\x89PNG\r\n\x1a\n")) or (mime == "jpeg" and image_bytes.startswith(b"\xff\xd8\xff")) or (mime == "webp" and image_bytes.startswith(b"RIFF") and image_bytes[8:12] == b"WEBP")
                if not valid_signature:
                    conn.close()
                    return self.send_json(400, {"error": "Yalnızca geçerli PNG, JPEG veya WebP görselleri kabul edilir."})
            if new_password and len(new_password) < 8:
                conn.close()
                return self.send_json(400, {"error": "Yeni şifre en az 8 karakter olmalıdır."})
            current = conn.execute("SELECT password_hash FROM users WHERE id = ?", (sess["user_id"],)).fetchone()
            if new_password and (not current_password or not verify_password(current_password, current["password_hash"])):
                conn.close()
                return self.send_json(400, {"error": "Şifreyi değiştirmek için mevcut şifrenizi doğru girin."})
            try:
                conn.execute(
                    """UPDATE users SET name = ?, username = ?, email = ?, specialty = ?, phone = ?,
                       institution = ?, profile_image = ?, bio = ?, profile_links = ? WHERE id = ?""",
                    (
                        name,
                        username,
                        email,
                        specialty,
                        phone,
                        institution,
                        profile_image,
                        bio,
                        json.dumps(cleaned_links, ensure_ascii=False),
                        sess["user_id"],
                    ),
                )
                if new_password:
                    conn.execute("UPDATE users SET password_hash = ? WHERE id = ?", (hash_password(new_password), sess["user_id"]))
                conn.execute("UPDATE sessions SET name = ?, email = ? WHERE user_id = ?", (name, email, sess["user_id"]))
                conn.commit()
            except psycopg.errors.UniqueViolation:
                conn.close()
                return self.send_json(400, {"error": "Bu kullanıcı adı veya e-posta başka bir hesapta kullanılıyor."})
            conn.close()
            log_audit(sess["user_id"], email, "PROFILE_UPDATED", "Öğretmen profil bilgileri güncellendi", ip)
            return self.send_json(200, {"message": "Profiliniz güncellendi."})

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
            subtitle = (data.get("subtitle") or "").strip()
            event_date = (data.get("event_date") or "").strip() or None
            event_time = (data.get("event_time") or "").strip()
            website_url = (data.get("website_url") or "").strip()
            description = (data.get("description") or "").strip()
            class_id = data.get("class_id") or None
            if not title:
                conn.close()
                return self.send_json(400, {"error": "Etkinlik başlığı zorunludur."})
            if event_date:
                try:
                    date.fromisoformat(event_date)
                except ValueError:
                    conn.close()
                    return self.send_json(400, {"error": "Etkinlik tarihi geçerli değil."})
            if website_url and (urlparse(website_url).scheme not in ("http", "https") or not urlparse(website_url).netloc):
                conn.close()
                return self.send_json(400, {"error": "Web adresi http:// veya https:// ile başlamalıdır."})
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
                """UPDATE events SET class_id = ?, title = ?, subtitle = ?, description = ?,
                   event_date = ?, event_time = ?, website_url = ? WHERE id = ? AND teacher_id = ?""",
                (class_id, title, subtitle, description, event_date, event_time, website_url, eid, sess["user_id"]),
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

        teacher_post_comment_del = re.fullmatch(r"/api/teacher-posts/(\d+)/comments/(\d+)", path)
        if teacher_post_comment_del:
            post_id, comment_id = map(int, teacher_post_comment_del.groups())
            comment = conn.execute(
                """SELECT c.id, c.teacher_id, p.teacher_id AS post_owner_id
                   FROM teacher_post_comments c
                   JOIN teacher_posts p ON p.id = c.post_id
                   WHERE c.id = ? AND c.post_id = ?""",
                (comment_id, post_id),
            ).fetchone()
            if not comment:
                conn.close()
                return self.send_json(404, {"error": "Yorum bulunamadı."})
            if comment["teacher_id"] != sess["user_id"] and comment["post_owner_id"] != sess["user_id"] and sess["role"] not in ("moderator", "admin"):
                conn.close()
                return self.send_json(403, {"error": "Bu yorumu silme yetkiniz yok."})
            conn.execute("DELETE FROM teacher_post_comments WHERE id = ?", (comment_id,))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Yorum silindi."})

        teacher_post_del = re.fullmatch(r"/api/teacher-posts/(\d+)", path)
        if teacher_post_del:
            post_id = int(teacher_post_del.group(1))
            post = conn.execute("SELECT id, teacher_id FROM teacher_posts WHERE id = ?", (post_id,)).fetchone()
            if not post:
                conn.close()
                return self.send_json(404, {"error": "Paylaşım bulunamadı."})
            if post["teacher_id"] != sess["user_id"] and sess["role"] not in ("moderator", "admin"):
                conn.close()
                return self.send_json(403, {"error": "Bu paylaşımı silme yetkiniz yok."})
            conn.execute("DELETE FROM teacher_posts WHERE id = ?", (post_id,))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Paylaşım silindi."})

        profile_record_match = re.fullmatch(r"/api/profile-records/(\d+)", path)
        if profile_record_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            deleted = conn.execute(
                "DELETE FROM teacher_profile_records WHERE id = ? AND teacher_id = ?",
                (int(profile_record_match.group(1)), sess["user_id"]),
            )
            if deleted.rowcount == 0:
                conn.close()
                return self.send_json(404, {"error": "Özgeçmiş kaydı bulunamadı."})
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Kayıt silindi."})

        ai_content_match = re.fullmatch(r"/api/my-ai-contents/(\d+)", path)
        if ai_content_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            deleted = conn.execute(
                "DELETE FROM teacher_ai_contents WHERE id = ? AND teacher_id = ?",
                (int(ai_content_match.group(1)), sess["user_id"]),
            )
            if not deleted.rowcount:
                conn.close()
                return self.send_json(404, {"error": "AI içerik kaydı bulunamadı."})
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "AI içerik kaydı silindi."})

        group_member_remove_match = re.fullmatch(r"/api/teacher-groups/(\d+)/members/(\d+)", path)
        if group_member_remove_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            group_id, teacher_id = map(int, group_member_remove_match.groups())
            caller = _get_group_membership(conn, group_id, sess["user_id"])
            if not caller:
                conn.close()
                return self.send_json(404, {"error": "Grup bulunamadı veya üye değilsiniz."})

            if sess["user_id"] == teacher_id:
                conn.execute("DELETE FROM teacher_group_members WHERE group_id = ? AND teacher_id = ?", (group_id, teacher_id))
                conn.execute("DELETE FROM teacher_group_reads WHERE group_id = ? AND teacher_id = ?", (group_id, teacher_id))
                msg = "Gruptan ayrıldınız."
                if teacher_id == caller["owner_id"]:
                    successor = conn.execute(
                        """SELECT teacher_id FROM teacher_group_members
                           WHERE group_id = ?
                           ORDER BY CASE WHEN role = 'admin' THEN 0 ELSE 1 END, added_at ASC
                           LIMIT 1""",
                        (group_id,),
                    ).fetchone()
                    if successor:
                        conn.execute("UPDATE teacher_groups SET owner_id = ? WHERE id = ?", (successor["teacher_id"], group_id))
                        conn.execute("UPDATE teacher_group_members SET role = 'admin' WHERE group_id = ? AND teacher_id = ?", (group_id, successor["teacher_id"]))
                        msg = "Gruptan çıktınız; yöneticilik başka bir üyeye devredildi."
                    else:
                        conn.execute("DELETE FROM teacher_groups WHERE id = ?", (group_id,))
                        msg = "Son üye olduğunuz için grup kapatıldı."
                conn.commit()
                conn.close()
                return self.send_json(200, {"message": msg, "left": True})

            if not caller["is_admin"]:
                conn.close()
                return self.send_json(403, {"error": "Bu grup üyesini çıkarma yetkiniz yok."})
            if teacher_id == caller["owner_id"]:
                conn.close()
                return self.send_json(400, {"error": "Grup kurucusu gruptan çıkarılamaz."})
            target_row = conn.execute("SELECT role FROM teacher_group_members WHERE group_id = ? AND teacher_id = ?", (group_id, teacher_id)).fetchone()
            if not target_row:
                conn.close()
                return self.send_json(404, {"error": "Üye grupta bulunamadı."})
            if not caller["is_owner"] and target_row["role"] == "admin":
                conn.close()
                return self.send_json(403, {"error": "Başka bir yöneticiyi yalnızca grup kurucusu çıkarabilir."})
            conn.execute("DELETE FROM teacher_group_members WHERE group_id = ? AND teacher_id = ?", (group_id, teacher_id))
            conn.execute("DELETE FROM teacher_group_reads WHERE group_id = ? AND teacher_id = ?", (group_id, teacher_id))
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Üye gruptan çıkarıldı."})

        group_delete_match = re.fullmatch(r"/api/teacher-groups/(\d+)", path)
        if group_delete_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            deleted = conn.execute("DELETE FROM teacher_groups WHERE id = ? AND owner_id = ?", (int(group_delete_match.group(1)), sess["user_id"]))
            if deleted.rowcount == 0:
                conn.close()
                return self.send_json(404, {"error": "Grup bulunamadı veya grup sahibi değilsiniz."})
            conn.commit()
            conn.close()
            return self.send_json(200, {"message": "Grup silindi."})

        friend_remove_match = re.fullmatch(r"/api/teachers/friends/(\d+)", path)
        if friend_remove_match:
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            teacher_id = int(friend_remove_match.group(1))
            conn.execute("DELETE FROM teacher_friendships WHERE (requester_id = ? AND recipient_id = ?) OR (requester_id = ? AND recipient_id = ?)", (sess["user_id"], teacher_id, teacher_id, sess["user_id"]))
        elif path.startswith("/api/teachers/follow/"):
            if sess["role"] != "teacher":
                conn.close()
                return self.send_json(403, {"error": "Öğretmen yetkisi gerekli."})
            teacher_id = path.rsplit("/", 1)[-1]
            if not teacher_id.isdigit():
                conn.close()
                return self.send_json(400, {"error": "Öğretmen kaydı geçersiz."})
            conn.execute("DELETE FROM teacher_follows WHERE follower_id = ? AND followed_id = ?", (sess["user_id"], int(teacher_id)))
        elif path.startswith("/api/parent-meetings/"):
            meeting_id = path.rsplit("/", 1)[-1]
            conn.execute("DELETE FROM parent_meeting_notes WHERE id = ? AND teacher_id = ?", (meeting_id, sess["user_id"]))
        elif path == "/api/class-plans":
            conn.execute("DELETE FROM class_annual_plans WHERE teacher_id = ?", (sess["user_id"],))
        elif path == "/api/classes":
            conn.execute("DELETE FROM classes WHERE teacher_id = ?", (sess["user_id"],))
            conn.execute("DELETE FROM students WHERE teacher_id = ?", (sess["user_id"],))
        elif path.startswith("/api/classes/"):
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
