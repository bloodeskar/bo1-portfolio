import hashlib
import os
import random
import secrets
import sqlite3
from flask import Flask, jsonify, request, send_from_directory, session

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DB_PATH = os.path.join(BASE_DIR, "studio.db")
PUBLIC_DIR = os.path.join(BASE_DIR, "public")

app = Flask(__name__, static_folder=PUBLIC_DIR, static_url_path="")
app.secret_key = os.environ.get("SECRET_KEY", "bo1_monster_secret_key_change_me_2026")


def hash_pw(password: str, salt: str = None) -> str:
    if not salt:
        salt = secrets.token_hex(16)
    dk = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt.encode("utf-8"), 100_000)
    return f"{salt}${dk.hex()}"


def verify_pw(password: str, stored: str) -> bool:
    if "$" not in stored:
        return hashlib.sha256(password.encode("utf-8")).hexdigest() == stored
    salt, _ = stored.split("$", 1)
    return hash_pw(password, salt) == stored


def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    return conn


def init_db():
    conn = get_db()
    c = conn.cursor()

    c.execute("""
        CREATE TABLE IF NOT EXISTS profile (
            id INTEGER PRIMARY KEY CHECK (id = 1),
            name TEXT,
            status TEXT,
            bio TEXT,
            avatar TEXT,
            telegram TEXT DEFAULT 'your_telegram',
            pin TEXT
        )
    """)
    try:
        c.execute("ALTER TABLE profile ADD COLUMN telegram TEXT DEFAULT 'your_telegram'")
    except sqlite3.OperationalError:
        pass

    c.execute("""
        CREATE TABLE IF NOT EXISTS services (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            title TEXT,
            stack TEXT,
            price TEXT,
            description TEXT
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS users (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT UNIQUE,
            password_hash TEXT,
            display_name TEXT,
            bio TEXT DEFAULT '',
            avatar TEXT DEFAULT '',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS orders (
            id TEXT PRIMARY KEY,
            user_id INTEGER,
            client_name TEXT,
            contact TEXT,
            service_title TEXT,
            details TEXT,
            status TEXT DEFAULT 'Новая',
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    c.execute("""
        CREATE TABLE IF NOT EXISTS messages (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            user_id INTEGER,
            sender TEXT,
            text TEXT,
            created_at DATETIME DEFAULT CURRENT_TIMESTAMP
        )
    """)

    if c.execute("SELECT COUNT(*) FROM profile").fetchone()[0] == 0:
        c.execute(
            "INSERT INTO profile (id, name, status, bio, avatar, telegram, pin) VALUES (1, ?, ?, ?, ?, ?, ?)",
            (
                "БОБУРБЕК",
                "Открыт к заказам • Dev",
                "Разрабатываю Telegram-ботов, скрипты автоматизации, десктоп-приложения и стильные сайты. Работаю на Python, Java, HTML и CSS.",
                "",
                "your_telegram",
                "7777",
            ),
        )

    if c.execute("SELECT COUNT(*) FROM services").fetchone()[0] == 0:
        c.executemany(
            "INSERT INTO services (title, stack, price, description) VALUES (?, ?, ?, ?)",
            [
                ("Telegram-бот под ключ", "Python", "от 30$", "Боты для магазинов, заявок, автоответов и интеграции с базами данных."),
                ("Скрипты и автоматизация", "Python", "от 20$", "Парсеры данных, автоматизация рутины, работа с API и файлами."),
                ("Приложения и бэкенд", "Java", "от 45$", "Надёжные программы, алгоритмы, серверная логика и учебные/рабочие проекты на Java."),
                ("Адаптивный сайт / Лендинг", "HTML / CSS", "от 35$", "Современная вёрстка с плавными анимациями, адаптацией под телефоны и чистым кодом."),
            ],
        )

    conn.commit()
    conn.close()


init_db()


@app.route("/")
def index():
    return send_from_directory(PUBLIC_DIR, "index.html")


@app.get("/api/public")
def api_public():
    conn = get_db()
    profile = dict(conn.execute("SELECT name, status, bio, avatar, telegram FROM profile WHERE id=1").fetchone())
    services = [dict(r) for r in conn.execute("SELECT * FROM services ORDER BY id ASC").fetchall()]
    conn.close()
    return jsonify({"profile": profile, "services": services})


@app.post("/api/auth/register")
def api_register():
    data = request.get_json(silent=True) or {}
    username = data.get("username", "").strip().lower()
    password = data.get("password", "")
    display_name = data.get("display_name", "").strip() or username
    if not username or len(password) < 4:
        return jsonify({"ok": False, "error": "Логин обязателен, пароль от 4 символов"}), 400
    conn = get_db()
    try:
        cur = conn.execute(
            "INSERT INTO users (username, password_hash, display_name) VALUES (?, ?, ?)",
            (username, hash_pw(password), display_name),
        )
        conn.commit()
        uid = cur.lastrowid
        session["user_id"] = uid
        user = dict(conn.execute("SELECT id, username, display_name, bio, avatar FROM users WHERE id=?", (uid,)).fetchone())
        return jsonify({"ok": True, "user": user}), 201
    except sqlite3.IntegrityError:
        return jsonify({"ok": False, "error": "Такой логин уже занят"}), 409
    finally:
        conn.close()


@app.post("/api/auth/login")
def api_login():
    data = request.get_json(silent=True) or {}
    username = data.get("username", "").strip().lower()
    password = data.get("password", "")
    conn = get_db()
    row = conn.execute("SELECT * FROM users WHERE username=?", (username,)).fetchone()
    conn.close()
    if not row or not verify_pw(password, row["password_hash"]):
        return jsonify({"ok": False, "error": "Неверный логин или пароль"}), 401
    session["user_id"] = row["id"]
    user = {k: row[k] for k in ("id", "username", "display_name", "bio", "avatar")}
    return jsonify({"ok": True, "user": user})


@app.get("/api/user/data")
def api_user_data():
    uid = session.get("user_id") or request.args.get("user_id")
    if not uid:
        return jsonify({"error": "Unauthorized"}), 401
    conn = get_db()
    user = conn.execute("SELECT id, username, display_name, bio, avatar FROM users WHERE id=?", (uid,)).fetchone()
    orders = [dict(r) for r in conn.execute("SELECT * FROM orders WHERE user_id=? ORDER BY created_at DESC", (uid,)).fetchall()]
    msgs = [dict(r) for r in conn.execute("SELECT * FROM messages WHERE user_id=? ORDER BY id ASC", (uid,)).fetchall()]
    conn.close()
    return jsonify({"user": dict(user) if user else None, "orders": orders, "messages": msgs})


@app.post("/api/user/profile")
def api_user_profile():
    data = request.get_json(silent=True) or {}
    uid = session.get("user_id") or data.get("user_id")
    if not uid:
        return jsonify({"ok": False, "error": "Unauthorized"}), 401
    conn = get_db()
    conn.execute(
        "UPDATE users SET display_name=?, bio=?, avatar=? WHERE id=?",
        (data.get("display_name", ""), data.get("bio", ""), data.get("avatar", ""), uid),
    )
    conn.commit()
    user = dict(conn.execute("SELECT id, username, display_name, bio, avatar FROM users WHERE id=?", (uid,)).fetchone())
    conn.close()
    return jsonify({"ok": True, "user": user})


@app.post("/api/messages")
def api_messages():
    data = request.get_json(silent=True) or {}
    sender = data.get("sender", "user")
    if sender == "owner" and not session.get("is_admin"):
        return jsonify({"ok": False, "error": "Forbidden"}), 403
    uid = data.get("user_id") if sender == "owner" else (session.get("user_id") or data.get("user_id"))
    text = data.get("text", "").strip()
    if not uid or not text:
        return jsonify({"ok": False}), 400
    conn = get_db()
    conn.execute("INSERT INTO messages (user_id, sender, text) VALUES (?, ?, ?)", (uid, sender, text))
    conn.commit()
    conn.close()
    return jsonify({"ok": True}), 201


@app.post("/api/orders")
def api_orders():
    data = request.get_json(silent=True) or {}
    order_id = f"DEV-{random.randint(1000, 9999)}"
    conn = get_db()
    conn.execute(
        "INSERT INTO orders (id, user_id, client_name, contact, service_title, details) VALUES (?, ?, ?, ?, ?, ?)",
        (
            order_id,
            session.get("user_id") or data.get("user_id"),
            data.get("client_name", "Гость"),
            data.get("contact", ""),
            data.get("service_title", "Индивидуальный проект"),
            data.get("details", ""),
        ),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True, "order_id": order_id}), 201


@app.post("/api/admin/login")
def api_admin_login():
    data = request.get_json(silent=True) or {}
    conn = get_db()
    real_pin = conn.execute("SELECT pin FROM profile WHERE id=1").fetchone()["pin"]
    conn.close()
    if str(data.get("pin", "")) == str(real_pin):
        session["is_admin"] = True
        return jsonify({"ok": True})
    return jsonify({"ok": False, "error": "Неверный PIN"}), 403


@app.get("/api/admin/data")
def api_admin_data():
    if not session.get("is_admin"):
        return jsonify({"error": "Forbidden"}), 403
    conn = get_db()
    orders = [dict(r) for r in conn.execute("SELECT * FROM orders ORDER BY created_at DESC").fetchall()]
    users = [dict(r) for r in conn.execute("SELECT id, username, display_name, bio, avatar FROM users ORDER BY id DESC").fetchall()]
    messages = [dict(r) for r in conn.execute("SELECT * FROM messages ORDER BY id ASC").fetchall()]
    conn.close()
    return jsonify({"orders": orders, "users": users, "messages": messages})


@app.post("/api/admin/profile")
def api_admin_profile():
    if not session.get("is_admin"):
        return jsonify({"ok": False, "error": "Forbidden"}), 403
    data = request.get_json(silent=True) or {}
    tg = data.get("telegram", "").strip().lstrip("@")
    conn = get_db()
    if data.get("pin"):
        conn.execute(
            "UPDATE profile SET name=?, status=?, bio=?, avatar=?, telegram=?, pin=? WHERE id=1",
            (data["name"], data["status"], data["bio"], data.get("avatar", ""), tg, data["pin"]),
        )
    else:
        conn.execute(
            "UPDATE profile SET name=?, status=?, bio=?, avatar=?, telegram=? WHERE id=1",
            (data["name"], data["status"], data["bio"], data.get("avatar", ""), tg),
        )
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.post("/api/admin/services")
def api_admin_add_service():
    if not session.get("is_admin"):
        return jsonify({"ok": False, "error": "Forbidden"}), 403
    data = request.get_json(silent=True) or {}
    conn = get_db()
    conn.execute(
        "INSERT INTO services (title, stack, price, description) VALUES (?, ?, ?, ?)",
        (data.get("title", ""), data.get("stack", "Python"), data.get("price", ""), data.get("description", "")),
    )
    conn.commit()
    conn.close()
    return jsonify({"ok": True}), 201


@app.delete("/api/admin/services/<int:sid>")
def api_admin_delete_service(sid):
    if not session.get("is_admin"):
        return jsonify({"ok": False, "error": "Forbidden"}), 403
    conn = get_db()
    conn.execute("DELETE FROM services WHERE id=?", (sid,))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


@app.post("/api/admin/order-status")
def api_admin_order_status():
    if not session.get("is_admin"):
        return jsonify({"ok": False, "error": "Forbidden"}), 403
    data = request.get_json(silent=True) or {}
    conn = get_db()
    conn.execute("UPDATE orders SET status=? WHERE id=?", (data.get("status"), data.get("id")))
    conn.commit()
    conn.close()
    return jsonify({"ok": True})


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=int(os.environ.get("PORT", 8000)))