"""Local preview and shared storage for Issue 6. Python standard library only."""
import argparse
from contextlib import contextmanager
import json
import re
import sqlite3
import threading
import time
import unicodedata
from datetime import datetime, timezone
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
API = '/api/gratitude-tree'
COLORS = {'red', 'gold', 'burgundy', 'ivory', 'silver', 'copper'}
PATTERNS = {'snowflake', 'stripes', 'stars', 'dots', 'diamonds', 'waves', 'branches', 'plain'}
SHAPES = {'round', 'drop', 'lantern'}
CARD_STYLES = {'ribbon', 'night', 'paper'}
# Whole words and inflected roots. The filter is deliberately shared by all clients.
PROFANITY = re.compile(
    r'\b(?:бля[дт][а-яё]*|бляд[а-яё]*|блять|бля|сука|суки|суку|сукой|'
    r'хуй[а-яё]*|хуе[а-яё]*|хуё[а-яё]*|нахуй|похуй|хули|охуе[а-яё]*|'
    r'пизд[а-яё]*|(?:за|вы|на|от|по|пере|про|с|у|до)?[её]бан[а-яё]*|ебат[а-яё]*|'
    r'ебнут[а-яё]*|[а-яё]*бляд[а-яё]*|мудак[а-яё]*|мудил[а-яё]*|'
    r'долбо[её]б[а-яё]*|дебил[а-яё]*|идиот[а-яё]*|тупиц[а-яё]*|'
    r'ничтожество|урод[а-яё]*|шлюх[а-яё]*|чмо|гнида|гниды|'
    r'fuck[a-z]*|shit|bitch[a-z]*|asshole[a-z]*)\b', re.IGNORECASE
)
CONFUSABLES = str.maketrans({'a': 'а', 'c': 'с', 'e': 'е', 'o': 'о',
                           'p': 'р', 'x': 'х', 'y': 'у', 'k': 'к'})


class Rejected(ValueError):
    pass


def clean_text(value, label, maximum, minimum=1):
    if not isinstance(value, str):
        raise Rejected(f'Заполните поле «{label}».')
    value = unicodedata.normalize('NFC', value)
    if any(unicodedata.category(c) in {'Cc', 'Cf'} and c not in '\n\r\t' for c in value):
        raise Rejected('Уберите невидимые символы из сообщения.')
    value = ' '.join(value.split())
    if not minimum <= len(value) <= maximum:
        raise Rejected(f'В поле «{label}» должно быть от {minimum} до {maximum} символов.')
    if re.search(r'https?://|www\.|<|>', value, re.I):
        raise Rejected('Пожалуйста, оставьте только текст, без ссылок и разметки.')
    # Also detect common mixed-alphabet and spaced-out spellings.
    candidates = [value.casefold(), value.casefold().translate(CONFUSABLES)]
    for candidate in candidates:
        joined = re.sub(r'(?<=\b[а-яё])[^\w]+(?=[а-яё]\b)', '', candidate)
        if PROFANITY.search(candidate) or PROFANITY.search(joined):
            raise Rejected('Давайте оставим на ёлке добрые слова. Переформулируйте сообщение.')
    return value


class Store:
    def __init__(self, path):
        self.path = Path(path)
        self.path.parent.mkdir(parents=True, exist_ok=True)
        with self.connect() as db:
            db.execute('''CREATE TABLE IF NOT EXISTS ornaments (
                id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT UNIQUE NOT NULL,
                recipient TEXT NOT NULL, sender TEXT NOT NULL, message TEXT NOT NULL,
                color TEXT NOT NULL, pattern TEXT NOT NULL, created_at TEXT NOT NULL,
                shape TEXT NOT NULL DEFAULT 'round',
                signature TEXT NOT NULL DEFAULT '',
                card_style TEXT NOT NULL DEFAULT 'ribbon')''')
            columns = {row['name'] for row in db.execute('PRAGMA table_info(ornaments)')}
            if 'shape' not in columns:
                db.execute("ALTER TABLE ornaments ADD COLUMN shape TEXT NOT NULL DEFAULT 'round'")
            if 'signature' not in columns:
                db.execute("ALTER TABLE ornaments ADD COLUMN signature TEXT NOT NULL DEFAULT ''")
            if 'card_style' not in columns:
                db.execute("ALTER TABLE ornaments ADD COLUMN card_style TEXT NOT NULL DEFAULT 'ribbon'")
            if 'deleted_at' not in columns:
                db.execute('ALTER TABLE ornaments ADD COLUMN deleted_at TEXT')

    @contextmanager
    def connect(self):
        db = sqlite3.connect(self.path, timeout=10)
        db.row_factory = sqlite3.Row
        try:
            with db:
                yield db
        finally:
            db.close()

    @staticmethod
    def public(row):
        return {k: row[k] for k in ('id', 'recipient', 'sender', 'message', 'color', 'pattern', 'shape', 'signature', 'card_style', 'created_at')}

    def list(self):
        with self.connect() as db:
            return [self.public(row) for row in db.execute('SELECT * FROM ornaments WHERE deleted_at IS NULL ORDER BY id')]

    def get_request(self, request_id):
        with self.connect() as db:
            row = db.execute('SELECT * FROM ornaments WHERE request_id = ? AND deleted_at IS NULL', (request_id,)).fetchone()
            return self.public(row) if row else None

    @staticmethod
    def validated(data):
        if not isinstance(data, dict):
            raise Rejected('Не удалось прочитать сообщение. Попробуйте ещё раз.')
        key = data.get('request_id', '')
        if not isinstance(key, str) or not re.fullmatch(r'[a-zA-Z0-9-]{20,80}', key):
            raise Rejected('Обновите страницу и попробуйте ещё раз.')
        recipient = clean_text(data.get('recipient', ''), 'Кому', 60, 0)
        sender = clean_text(data.get('sender', ''), 'Ваше имя', 60, 0)
        message = clean_text(data.get('message', ''), 'За что спасибо', 280, 0)
        signature = clean_text(data.get('signature', ''), 'Подпись на открытке', 100, 0)
        if not any((recipient, sender, message, signature)):
            raise Rejected('Заполните хотя бы одно поле открытки.')
        card_style = data.get('card_style', 'ribbon')
        if not isinstance(card_style, str) or card_style not in CARD_STYLES:
            raise Rejected('Выберите оформление открытки.')
        color, pattern = data.get('color'), data.get('pattern')
        if not isinstance(color, str) or not isinstance(pattern, str) or color not in COLORS or pattern not in PATTERNS:
            raise Rejected('Выберите цвет и оформление шара.')
        shape = data.get('shape', 'round')
        if not isinstance(shape, str) or shape not in SHAPES:
            raise Rejected('Выберите форму игрушки.')
        return key, recipient, sender, message, color, pattern, shape, signature, card_style

    def add(self, data):
        key, recipient, sender, message, color, pattern, shape, signature, card_style = self.validated(data)
        now = datetime.now(timezone.utc).isoformat()
        with self.connect() as db:
            db.execute('INSERT OR IGNORE INTO ornaments '
                       '(request_id, recipient, sender, message, color, pattern, shape, signature, card_style, created_at) '
                       'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
                       (key, recipient, sender, message, color, pattern, shape, signature, card_style, now))
            row = db.execute('SELECT * FROM ornaments WHERE request_id = ?', (key,)).fetchone()
            if row['deleted_at'] is not None:
                raise Rejected('Это послание удалено. Создайте новый шар.')
            return self.public(row)

    def update(self, ornament_id, data):
        key, recipient, sender, message, color, pattern, shape, signature, card_style = self.validated(data)
        with self.connect() as db:
            changed = db.execute('UPDATE ornaments SET recipient = ?, sender = ?, message = ?, '
                                 'color = ?, pattern = ?, shape = ?, signature = ?, card_style = ? '
                                 'WHERE id = ? AND request_id = ? AND deleted_at IS NULL',
                                 (recipient, sender, message, color, pattern, shape, signature,
                                  card_style, ornament_id, key))
            if not changed.rowcount:
                return None
            row = db.execute('SELECT * FROM ornaments WHERE id = ?', (ornament_id,)).fetchone()
            return self.public(row)

    def remove(self, ornament_id, data):
        key = data.get('request_id') if isinstance(data, dict) else None
        if not isinstance(key, str) or not re.fullmatch(r'[a-zA-Z0-9-]{20,80}', key):
            raise Rejected('Не удалось подтвердить доступ к посланию.')
        with self.connect() as db:
            owner = db.execute('SELECT id FROM ornaments WHERE id = ? AND request_id = ?', (ornament_id, key)).fetchone()
            if not owner:
                return False
            db.execute('UPDATE ornaments SET deleted_at = COALESCE(deleted_at, ?) WHERE id = ?',
                       (datetime.now(timezone.utc).isoformat(), ornament_id))
            return True


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, store, **kwargs):
        self.store = store
        super().__init__(*args, directory=str(ROOT), **kwargs)

    def json_response(self, code, payload):
        content = json.dumps(payload, ensure_ascii=False).encode('utf-8')
        self.send_response(code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Content-Length', str(len(content)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.end_headers()
        self.wfile.write(content)

    def end_headers(self):
        self.send_header('X-Content-Type-Options', 'nosniff')
        super().end_headers()

    def do_GET(self):
        path = urlsplit(self.path).path
        if path == API + '/ornaments':
            return self.json_response(200, {'ornaments': self.store.list()})
        if path.startswith('/api/'):
            return self.json_response(404, {'error': 'Страница не найдена.'})
        return super().do_GET()

    def do_POST(self):
        if urlsplit(self.path).path != API + '/ornaments':
            return self.json_response(404, {'error': 'Страница не найдена.'})
        return self.save_ornament()

    def do_PUT(self):
        match = re.fullmatch(re.escape(API) + r'/ornaments/([1-9][0-9]*)', urlsplit(self.path).path)
        if not match:
            return self.json_response(404, {'error': 'Страница не найдена.'})
        return self.save_ornament(int(match.group(1)))

    def do_DELETE(self):
        match = re.fullmatch(re.escape(API) + r'/ornaments/([1-9][0-9]*)', urlsplit(self.path).path)
        if not match:
            return self.json_response(404, {'error': 'Страница не найдена.'})
        return self.save_ornament(int(match.group(1)), delete=True)

    def save_ornament(self, ornament_id=None, delete=False):
        # Accept only same-origin JSON; a third-party form cannot publish messages.
        origin = self.headers.get('Origin')
        if origin and urlsplit(origin).netloc != self.headers.get('Host'):
            return self.json_response(403, {'error': 'Откройте ёлку на сайте дайджеста.'})
        if self.headers.get_content_type() != 'application/json':
            return self.json_response(415, {'error': 'Нужен текст сообщения.'})
        try:
            size = int(self.headers.get('Content-Length', 0))
            if not 0 < size <= 8192:
                return self.json_response(413, {'error': 'Сообщение слишком большое.'})
            data = json.loads(self.rfile.read(size))
            # Retrying the same draft is safe even if the previous response was lost.
            key = data.get('request_id') if isinstance(data, dict) else None
            previous = self.store.get_request(key) if ornament_id is None and isinstance(key, str) else None
            if previous:
                return self.json_response(200, {'ornament': previous})
            with self.server.rate_lock:
                now = time.monotonic()
                ip = self.client_address[0]
                hits = [t for t in self.server.rate_hits.get(ip, []) if now - t < 60]
                if len(hits) >= 120:
                    return self.json_response(429, {'error': 'Слишком много сообщений подряд. Подождите минуту.'})
                if delete:
                    removed = self.store.remove(ornament_id, data)
                    if not removed:
                        return self.json_response(404, {'error': 'Не удалось найти ваше послание.'})
                    self.server.rate_hits[ip] = hits + [now]
                    return self.json_response(200, {'deleted': True})
                ornament = self.store.add(data) if ornament_id is None else self.store.update(ornament_id, data)
                if ornament is None:
                    return self.json_response(404, {'error': 'Не удалось найти ваше послание для редактирования.'})
                self.server.rate_hits[ip] = hits + [now]
            return self.json_response(201 if ornament_id is None else 200, {'ornament': ornament})
        except (ValueError, UnicodeDecodeError) as error:
            message = str(error) if isinstance(error, Rejected) else 'Не удалось прочитать сообщение.'
            return self.json_response(400, {'error': message})
        except sqlite3.Error:
            return self.json_response(503, {'error': 'Не получилось сохранить шар. Попробуйте чуть позже.'})

    def list_directory(self, path):
        self.send_error(404)
        return None

    def send_head(self):
        path = Path(self.translate_path(self.path)).resolve()
        allowed = {'.html', '.css', '.js', '.png', '.jpg', '.jpeg', '.webp', '.svg',
                   '.ico', '.gif', '.woff', '.woff2', '.ttf', '.pdf', '.mp3', '.mp4', '.glb'}
        if not path.is_relative_to(ROOT) or any(p.startswith('.') for p in path.relative_to(ROOT).parts) or path.suffix.lower() not in allowed:
            self.send_error(404)
            return None
        return super().send_head()


def make_server(host, port, db_path):
    handler = partial(Handler, store=Store(db_path))
    server = ThreadingHTTPServer((host, port), handler)
    server.rate_hits, server.rate_lock = {}, threading.Lock()
    return server


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', default='127.0.0.1')
    parser.add_argument('--port', type=int, default=59644)
    parser.add_argument('--database', default=str(ROOT / '.digest-data/gratitude-tree.sqlite3'))
    args = parser.parse_args()
    server = make_server(args.host, args.port, args.database)
    print(f'Ёлка благодарностей: http://{args.host}:{server.server_port}/mockup-issue6.html#wish', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
    finally:
        server.server_close()
