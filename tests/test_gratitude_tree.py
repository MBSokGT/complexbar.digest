import json
import sqlite3
from pathlib import Path
import sys
import tempfile
import threading
import unittest
import urllib.error
import urllib.request
import uuid

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from gratitude_server import Rejected, Store, make_server


def payload(**changes):
    return dict(request_id=str(uuid.uuid4()), recipient='Команде склада', sender='Тестовый коллега',
                message='Спасибо за помощь со сложным проектом!', color='red', pattern='snowflake', **changes)


class StorageTests(unittest.TestCase):
    def setUp(self):
        self.folder = tempfile.TemporaryDirectory()
        self.path = Path(self.folder.name) / 'test.sqlite3'
        self.store = Store(self.path)

    def tearDown(self):
        self.folder.cleanup()

    def test_persistence_and_shared_storage(self):
        saved = self.store.add(payload())
        self.assertEqual(Store(self.path).list(), [saved])

    def test_retries_do_not_publish_twice(self):
        item = payload()
        first = self.store.add(item)
        self.assertEqual(self.store.add(item), first)
        self.assertEqual(len(self.store.list()), 1)

    def test_owner_can_correct_same_ornament_without_duplicate(self):
        item = payload(signature='Обнимаю, Маша')
        first = self.store.add(item)
        edited = self.store.update(first['id'], {**item, 'message': 'Спасибо за поддержку!', 'card_style': 'night'})
        self.assertEqual((edited['id'], edited['created_at']), (first['id'], first['created_at']))
        self.assertEqual(edited['message'], 'Спасибо за поддержку!')
        self.assertEqual(edited['card_style'], 'night')
        self.assertEqual(Store(self.path).list(), [edited])
        self.assertNotIn('request_id', edited)

    def test_edit_requires_owner_key_and_passes_moderation(self):
        item = payload()
        first = self.store.add(item)
        self.assertIsNone(self.store.update(first['id'], payload()))
        with self.assertRaises(Rejected):
            self.store.update(first['id'], {**item, 'message': 'Ты идиот'})
        self.assertEqual(self.store.list(), [first])

    def test_owner_removes_only_their_message_and_cannot_republish_old_key(self):
        item = payload()
        first = self.store.add(item)
        other = self.store.add(payload())
        self.assertFalse(self.store.remove(first['id'], payload()))
        self.assertEqual(len(self.store.list()), 2)
        self.assertTrue(self.store.remove(first['id'], item))
        self.assertTrue(self.store.remove(first['id'], item))
        self.assertEqual(Store(self.path).list(), [other])
        self.assertIsNone(self.store.get_request(item['request_id']))
        self.assertIsNone(self.store.update(first['id'], item))
        with self.assertRaises(Rejected):
            self.store.add(item)
        with sqlite3.connect(self.path) as db:
            self.assertIsNotNone(db.execute('SELECT deleted_at FROM ornaments WHERE id = ?', (first['id'],)).fetchone()[0])

    def test_moderation_and_obfuscation(self):
        for message in ['Ты идиот', 'ты д е б и л', 'это хyй', 'fuck you']:
            with self.subTest(message=message), self.assertRaises(Rejected):
                self.store.add({**payload(), 'message': message})
        self.assertEqual(self.store.list(), [])

    def test_legitimate_text_and_multilingual_names(self):
        for sender in ['Степан', 'Әлия', 'Alex']:
            saved = self.store.add({**payload(), 'sender': sender, 'message': 'Спасибо за помощь, когда были колебания.'})
            self.assertEqual(saved['sender'], sender)

    def test_no_html_links_or_invisible_bypasses(self):
        for message in ['<img src=x onerror=alert(1)>', 'https://example.com', 'Спасибо\u200b']:
            with self.subTest(message=message), self.assertRaises(Rejected):
                self.store.add({**payload(), 'message': message})

    def test_limits_and_enum_types(self):
        for changes in [{'message': 'а'*281}, {'sender': None}, {'color': ['red']}, {'pattern': 'script'}, {'shape': ['round']}, {'shape': 'unknown'}, {'signature': 'а'*101}, {'signature': None}, {'signature': '<b>Имя</b>'}, {'signature': 'ты идиот'}, {'card_style': ['ribbon']}, {'card_style': 'unknown'}, {'request_id': 'bad'}]:
            with self.subTest(changes=changes), self.assertRaises(Rejected):
                self.store.add({**payload(), **changes})

    def test_new_design_persists_with_message(self):
        saved = self.store.add({**payload(), 'color': 'silver', 'pattern': 'branches', 'shape': 'drop'})
        reopened = Store(self.path).list()[0]
        self.assertEqual(reopened, saved)
        self.assertEqual((reopened['color'], reopened['pattern'], reopened['shape']), ('silver', 'branches', 'drop'))

    def test_optional_card_fields_stay_empty_when_saved_and_edited(self):
        for field in ['recipient', 'message', 'signature']:
            item = {**payload(), 'recipient':'', 'sender':'', 'message':'', 'signature':''}
            item[field] = 'Спасибо за этот год!'
            saved = self.store.add(item)
            for name in ['recipient', 'sender', 'message', 'signature']:
                self.assertEqual(saved[name], item[name])
            self.assertEqual(Store(self.path).get_request(item['request_id']), saved)
        item = payload(signature='Обнимаю, Маша')
        saved = self.store.add(item)
        edited = self.store.update(saved['id'], {**item, 'recipient':'', 'sender':'', 'signature':''})
        self.assertEqual((edited['recipient'],edited['sender'],edited['signature']), ('','',''))
        self.assertEqual(edited['message'], item['message'])
        with self.assertRaises(Rejected):
            self.store.add({**payload(), 'recipient':' ', 'sender':'', 'message':'', 'signature':''})

    def test_custom_card_and_signature_persist(self):
        for style in ['ribbon', 'night', 'paper']:
            item = payload(signature='Обнимаю, Маша', card_style=style)
            saved = self.store.add(item)
            self.assertEqual(saved['signature'], 'Обнимаю, Маша')
            self.assertEqual(saved['card_style'], style)
            self.assertEqual(Store(self.path).get_request(item['request_id']), saved)

    def test_old_clients_can_publish_without_card_options(self):
        saved = self.store.add(payload())
        self.assertEqual(saved['signature'], '')
        self.assertEqual(saved['card_style'], 'ribbon')

    def test_legacy_messages_migrate_without_content_changes(self):
        legacy_path = Path(self.folder.name) / 'legacy.sqlite3'
        with sqlite3.connect(legacy_path) as db:
            db.execute('''CREATE TABLE ornaments (
                id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT UNIQUE NOT NULL,
                recipient TEXT NOT NULL, sender TEXT NOT NULL, message TEXT NOT NULL,
                color TEXT NOT NULL, pattern TEXT NOT NULL, created_at TEXT NOT NULL)''')
            item = payload()
            db.execute('INSERT INTO ornaments (request_id, recipient, sender, message, color, pattern, created_at) '
                       'VALUES (?, ?, ?, ?, ?, ?, ?)',
                       (item['request_id'], item['recipient'], item['sender'], item['message'], item['color'], item['pattern'], '2026-12-03'))
        migrated = Store(legacy_path).list()
        self.assertEqual(len(migrated), 1)
        self.assertEqual(migrated[0]['message'], item['message'])
        self.assertEqual(migrated[0]['shape'], 'round')
        self.assertEqual(migrated[0]['signature'], '')
        self.assertEqual(migrated[0]['card_style'], 'ribbon')
        self.assertEqual(Store(legacy_path).get_request(item['request_id']), migrated[0])

    def test_previous_shape_schema_migrates_without_changes(self):
        legacy_path = Path(self.folder.name) / 'with-shapes.sqlite3'
        with sqlite3.connect(legacy_path) as db:
            db.execute('''CREATE TABLE ornaments (
                id INTEGER PRIMARY KEY AUTOINCREMENT, request_id TEXT UNIQUE NOT NULL,
                recipient TEXT NOT NULL, sender TEXT NOT NULL, message TEXT NOT NULL,
                color TEXT NOT NULL, pattern TEXT NOT NULL, created_at TEXT NOT NULL,
                shape TEXT NOT NULL DEFAULT 'round')''')
            item = payload()
            db.execute('INSERT INTO ornaments (request_id, recipient, sender, message, color, pattern, created_at, shape) '
                       'VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
                       (item['request_id'], item['recipient'], item['sender'], item['message'], item['color'], item['pattern'], '2026-12-03', 'lantern'))
        saved = Store(legacy_path).list()[0]
        self.assertEqual(saved['shape'], 'lantern')
        self.assertEqual(saved['signature'], '')
        self.assertEqual(saved['card_style'], 'ribbon')
        for key in ['recipient', 'sender', 'message', 'color', 'pattern']:
            self.assertEqual(saved[key], item[key])


class HTTPTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.folder = tempfile.TemporaryDirectory()
        cls.server = make_server('127.0.0.1', 0, Path(cls.folder.name)/'test.sqlite3')
        cls.thread = threading.Thread(target=cls.server.serve_forever, daemon=True)
        cls.thread.start()
        cls.base = f'http://127.0.0.1:{cls.server.server_port}'

    @classmethod
    def tearDownClass(cls):
        cls.server.shutdown(); cls.server.server_close(); cls.thread.join(); cls.folder.cleanup()

    def request(self, path, data=None, headers=None, method=None):
        req = urllib.request.Request(self.base+path, data=data, headers=headers or {}, method=method)
        try:
            with urllib.request.urlopen(req) as response:
                return response.status, response.read()
        except urllib.error.HTTPError as error:
            try:
                return error.code, error.read()
            finally:
                error.close()

    def test_publish_then_read_from_second_client(self):
        status, content = self.request('/api/gratitude-tree/ornaments', json.dumps(payload()).encode(), {'Content-Type':'application/json', 'Origin':self.base})
        self.assertEqual(status, 201)
        saved = json.loads(content)['ornament']
        status, content = self.request('/api/gratitude-tree/ornaments')
        self.assertEqual(status, 200)
        self.assertIn(saved, json.loads(content)['ornaments'])
        self.assertNotIn('request_id', saved)

    def test_reject_cross_origin_and_malformed_requests(self):
        self.assertEqual(self.request('/api/gratitude-tree/ornaments', b'{}', {'Content-Type':'application/json','Origin':'https://example.com'})[0], 403)
        self.assertEqual(self.request('/api/gratitude-tree/ornaments', b'not-json', {'Content-Type':'application/json'})[0], 400)
        self.assertEqual(self.request('/api/gratitude-tree/ornaments', b'{}', {'Content-Type':'text/plain'})[0], 415)

    def test_edit_endpoint_preserves_identity_and_rejects_other_clients(self):
        item = payload()
        headers = {'Content-Type': 'application/json', 'Origin': self.base}
        _, content = self.request('/api/gratitude-tree/ornaments', json.dumps(item).encode(), headers)
        first = json.loads(content)['ornament']
        path = '/api/gratitude-tree/ornaments/' + str(first['id'])
        changed = {**item, 'message': 'Спасибо за заботу!'}
        self.assertEqual(self.request(path, json.dumps(changed).encode(), {**headers, 'Origin': 'https://example.com'}, 'PUT')[0], 403)
        self.assertEqual(self.request(path, json.dumps(payload()).encode(), headers, 'PUT')[0], 404)
        status, content = self.request(path, json.dumps(changed).encode(), headers, 'PUT')
        edited = json.loads(content)['ornament']
        self.assertEqual(status, 200)
        self.assertEqual(edited['message'], changed['message'])
        self.assertEqual(edited['id'], first['id'])
        self.assertNotIn('request_id', edited)

    def test_private_files_are_never_static_downloads(self):
        for path in ['/gratitude_server.py', '/.git/config', '/.digest-data/gratitude-tree.sqlite3', '/assets/issue6/sales/sources.json']:
            self.assertEqual(self.request(path)[0], 404)
        self.assertEqual(self.request('/assets/issue6/gratitude-tree.js')[0], 200)

    def test_delete_requires_owner_key_and_same_origin(self):
        item = payload()
        headers = {'Content-Type':'application/json','Origin':self.base}
        _, content = self.request('/api/gratitude-tree/ornaments', json.dumps(item).encode(), headers)
        first = json.loads(content)['ornament']
        path = '/api/gratitude-tree/ornaments/' + str(first['id'])
        self.assertEqual(self.request(path, json.dumps(item).encode(), {**headers,'Origin':'https://example.com'}, 'DELETE')[0], 403)
        self.assertEqual(self.request(path, json.dumps(payload()).encode(), headers, 'DELETE')[0], 404)
        status, content = self.request(path, json.dumps({'request_id':item['request_id']}).encode(), headers, 'DELETE')
        self.assertEqual((status,json.loads(content)), (200,{'deleted':True}))
        _, content = self.request('/api/gratitude-tree/ornaments')
        self.assertNotIn(first,json.loads(content)['ornaments'])


if __name__ == '__main__':
    unittest.main()
