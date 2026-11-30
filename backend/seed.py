import json
import os
from pathlib import Path

from werkzeug.security import generate_password_hash

from .app import app
from .db import get_db
from .routes.question_bank import QUESTION_BANK

SEEDS_DIR = Path(__file__).with_name('seeds')
LESSONS_SEED_FILE = SEEDS_DIR / 'lessons_seed.json'


def load_lesson_seed() -> dict:
    with LESSONS_SEED_FILE.open(encoding='utf-8') as seed_file:
        seed = json.load(seed_file)
    if not isinstance(seed.get('topics'), list) or not isinstance(seed.get('lessons'), list):
        raise ValueError(f'{LESSONS_SEED_FILE} must contain topics and lessons arrays')
    return seed


def seed_database() -> None:
    seed = load_lesson_seed()
    with app.app_context():
        db = get_db()
        db.execute(
            'INSERT OR IGNORE INTO users (username, password_hash, role) VALUES (?, ?, ?)',
            ('admin', generate_password_hash(os.environ.get('ADMIN_PASSWORD', 'admin-dev-password')), 'admin'),
        )

        topic_ids: dict[str, int] = {}
        for topic_order, topic in enumerate(seed['topics'], start=1):
            slug = topic['slug']
            row = db.execute('SELECT id FROM topics WHERE slug = ?', (slug,)).fetchone()
            if row is None:
                # Reuse the earlier starter topic row when possible.
                row = db.execute('SELECT id FROM topics WHERE title = ? AND slug IS NULL', (topic['title'],)).fetchone()

            values = (
                topic['title'], slug, topic.get('description', ''), topic.get('order', topic_order),
                json.dumps(topic.get('useful_methods', []), ensure_ascii=False),
                topic.get('methods_setup_code', ''),
            )
            if row is None:
                cursor = db.execute(
                    '''INSERT INTO topics
                       (title, slug, description, order_no, useful_methods, methods_setup_code, owner_id, is_public)
                       VALUES (?, ?, ?, ?, ?, ?, NULL, 1)''',
                    values,
                )
                topic_id = int(cursor.lastrowid)
            else:
                topic_id = int(row['id'])
                db.execute(
                    '''UPDATE topics SET title = ?, slug = ?, description = ?, order_no = ?,
                       useful_methods = ?, methods_setup_code = ?, is_public = 1 WHERE id = ?''',
                    (*values, topic_id),
                )
            topic_ids[slug] = topic_id

        for lesson in seed['lessons']:
            slug = lesson['topic_slug']
            if slug not in topic_ids:
                raise ValueError(f'Lesson {lesson.get("title")!r} refers to unknown topic {slug!r}')
            topic_id = topic_ids[slug]
            content = json.dumps(lesson, ensure_ascii=False)
            existing = db.execute(
                'SELECT id FROM lessons WHERE topic_id = ? AND title = ?',
                (topic_id, lesson['title']),
            ).fetchone()
            if existing is None:
                db.execute(
                    'INSERT INTO lessons (topic_id, title, content, order_no) VALUES (?, ?, ?, ?)',
                    (topic_id, lesson['title'], content, lesson['order_no']),
                )
            else:
                db.execute(
                    'UPDATE lessons SET content = ?, order_no = ? WHERE id = ?',
                    (content, lesson['order_no'], existing['id']),
                )

        for topic in seed['topics']:
            topic_id = topic_ids[topic['slug']]
            for text, options, answer, explanation in QUESTION_BANK.get(topic['title'], []):
                db.execute(
                    'INSERT INTO questions (topic_id, text, options, answer_index, explanation) '
                    'SELECT ?, ?, ?, ?, ? WHERE NOT EXISTS '
                    '(SELECT 1 FROM questions WHERE topic_id = ? AND text = ?)',
                    (topic_id, text, json.dumps(options), answer, explanation, topic_id, text),
                )

        for name, cost in [('Snack', 20), ('Drink', 15), ('Lunch', 30), ('Cake', 25)]:
            db.execute(
                'INSERT OR IGNORE INTO items (name, cost) SELECT ?, ? WHERE NOT EXISTS '
                '(SELECT 1 FROM items WHERE name = ?)',
                (name, cost, name),
            )
        db.commit()


if __name__ == '__main__':
    seed_database()
