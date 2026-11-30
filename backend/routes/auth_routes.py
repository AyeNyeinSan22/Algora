import re
import sqlite3
import time

from flask import Blueprint, jsonify, request, session
from werkzeug.security import check_password_hash, generate_password_hash
from ..auth import error, login_required
from ..db import get_db

bp = Blueprint('auth', __name__)

# 2 to 20 characters: letters, digits and underscore only.
USERNAME_RE = re.compile(r'^[A-Za-z0-9_]{2,20}$')
MIN_PASSWORD_LEN = 6

# Deliberately simple per-username attempt counter: no locks, no sleep, just a counter held
# in memory. It only slows down guessing against one name; it is not a substitute for real
# rate limiting in production.
MAX_ATTEMPTS = 5
ATTEMPT_WINDOW_SECONDS = 300
_failed_attempts: dict[str, list[float]] = {}


def _too_many_attempts(username: str) -> bool:
    now = time.monotonic()
    recent = [t for t in _failed_attempts.get(username, []) if now - t < ATTEMPT_WINDOW_SECONDS]
    _failed_attempts[username] = recent
    return len(recent) >= MAX_ATTEMPTS


def _record_failure(username: str) -> None:
    _failed_attempts.setdefault(username, []).append(time.monotonic())


def _clear_failures(username: str) -> None:
    _failed_attempts.pop(username, None)


def public_user(row):
    return {'id': row['id'], 'username': row['username'], 'role': row['role'], 'points': row['points'], 'avatarColor': row['avatar_color'], 'avatarId': row['avatar']}


@bp.post('/api/login')
def login():
    """Sign in. The account is created the first time a username is used.

    The password length rule is enforced when the account is created, so an existing account
    (for example an admin seeded from a short ADMIN_PASSWORD) can never lock itself out.
    """
    data = request.get_json(silent=True) or {}
    username = data.get('username')
    password = data.get('password')

    if not isinstance(username, str) or not isinstance(password, str):
        return error('Username and password are required', 400)
    username = username.strip()
    if not USERNAME_RE.match(username):
        return error('Username must be 2 to 20 characters: letters, numbers and underscores only', 400)
    if not password:
        return error('Password is required', 400)

    if _too_many_attempts(username):
        return error('Too many attempts for this name. Wait a few minutes and try again.', 429)

    db = get_db()
    user = db.execute('SELECT * FROM users WHERE username = ?', (username,)).fetchone()

    if user is None:
        if len(password) < MIN_PASSWORD_LEN:
            return error(f'Password must be at least {MIN_PASSWORD_LEN} characters', 400)
        try:
            cursor = db.execute(
                'INSERT INTO users (username, password_hash) VALUES (?, ?)',
                (username, generate_password_hash(password)),
            )
            db.commit()
        except sqlite3.IntegrityError:
            # Lost a race with another first-time login for the same name: fall back to checking it.
            user = db.execute('SELECT * FROM users WHERE username = ?', (username,)).fetchone()
        else:
            user = db.execute('SELECT * FROM users WHERE id = ?', (cursor.lastrowid,)).fetchone()

    if user is None:
        return error('Could not create that account. Try another name.', 500)
    if not check_password_hash(user['password_hash'], password):
        _record_failure(username)
        return error('Wrong password for that name. Try again.', 401)

    _clear_failures(username)
    session.clear()
    session['user_id'] = user['id']
    return jsonify(success=True, data=public_user(user))


@bp.post('/api/logout')
def logout():
    session.clear()
    return jsonify(success=True, message='Logged out')


@bp.get('/api/me')
@login_required
def me():
    row = get_db().execute('SELECT * FROM users WHERE id = ?', (session['user_id'],)).fetchone()
    if row is None:
        session.clear()
        return error('Authentication required', 401)
    return jsonify(success=True, data=public_user(row))


AVATAR_IDS = frozenset({'sky', 'coral', 'mint', 'violet', 'gold', 'rose'})


@bp.patch('/api/me/avatar')
@login_required
def update_avatar():
    body = request.get_json(silent=True) or {}
    avatar_id = body.get('avatarId')
    if not isinstance(avatar_id, str) or avatar_id not in AVATAR_IDS:
        return error('avatarId is not available', 400)
    db = get_db()
    user_id = session['user_id']
    db.execute('UPDATE users SET avatar = ? WHERE id = ?', (avatar_id, user_id))
    db.commit()
    row = db.execute('SELECT * FROM users WHERE id = ?', (user_id,)).fetchone()
    if row is None:
        session.clear()
        return error('Authentication required', 401)
    return jsonify(success=True, data=public_user(row))
