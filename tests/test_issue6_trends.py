import re
import unittest
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


class TextAndLinks(HTMLParser):
    def __init__(self):
        super().__init__()
        self.text, self.ids, self.anchors = [], [], []

    def handle_starttag(self, tag, attrs):
        attrs = dict(attrs)
        if 'id' in attrs:
            self.ids.append(attrs['id'])
        if tag == 'a' and attrs.get('href', '').startswith('#'):
            self.anchors.append(attrs['href'][1:])

    def handle_data(self, data):
        self.text.append(data)


def clean(text):
    return ' '.join(text.split())


class TrendsContentTests(unittest.TestCase):
    def test_entire_supplied_text_is_preserved_in_order(self):
        page = (ROOT / 'mockup-issue6.html').read_text()
        start = re.search(r'<section\b[^>]*id="trends"[^>]*>', page).start()
        end = re.search(r'<section\b[^>]*id="wish"[^>]*>', page).start()
        rendered = TextAndLinks()
        rendered.feed(page[start:end])
        text = clean(' '.join(rendered.text))
        original = (ROOT / 'content/issue6/horeca-2027.md').read_text()
        cursor = 0
        for block in re.split(r'\n\s*\n', original):
            block = block.strip()
            if not block or block == '---' or block.startswith('# Дайджест'):
                continue
            block = re.sub(r'^#{1,3}\s+(?:\d{2}\.\s+)?', '', block)
            block = re.sub(r'^-\s+', '', block, flags=re.M).replace('**', '')
            expected = clean(block)
            position = text.find(expected, cursor)
            self.assertGreaterEqual(position, cursor, f'Missing or reordered content: {expected[:100]}')
            cursor = position + len(expected)

    def test_seven_sections_and_valid_anchors(self):
        page = (ROOT / 'mockup-issue6.html').read_text()
        parsed = TextAndLinks()
        parsed.feed(page)
        self.assertEqual(len(parsed.ids), len(set(parsed.ids)), 'Duplicate IDs')
        self.assertTrue(set(parsed.anchors).issubset(parsed.ids), 'Broken anchors')
        toc = re.search(r'<nav class="advent-grid"[^>]*>(.*?)</nav>', page, re.S)[1]
        links = re.findall(r'href="#([^"]+)"', toc)
        self.assertEqual(links, ['cases', 'procurement', 'logistics', 'training', 'restaurants', 'trends', 'wish'])
        chapters = re.findall(r'<article class="trends-chapter" id="([^"]+)"', page)
        self.assertEqual(len(chapters), 10)
        self.assertTrue(all(chapter in parsed.anchors for chapter in chapters))


if __name__ == '__main__':
    unittest.main()
