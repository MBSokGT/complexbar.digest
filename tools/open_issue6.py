"""Start or reuse the local Issue 6 preview, then open it in a browser."""
import json
from pathlib import Path
import subprocess
import sys
import time
from urllib.error import URLError
from urllib.request import urlopen
import webbrowser

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = 'http://127.0.0.1:59644'
URL = ORIGIN + '/mockup-issue6.html#wish'


def available():
    try:
        with urlopen(ORIGIN + '/api/gratitude-tree/ornaments', timeout=0.5) as response:
            data = json.load(response)
            return isinstance(data, dict) and isinstance(data.get('ornaments'), list)
    except (OSError, URLError, ValueError):
        return False


def main():
    if not available():
        data_dir = ROOT / '.digest-data'
        data_dir.mkdir(parents=True, exist_ok=True)
        with (data_dir / 'preview.log').open('ab') as log:
            process = subprocess.Popen(
                [sys.executable, str(ROOT / 'gratitude_server.py'), '--port', '59644'],
                cwd=ROOT, stdin=subprocess.DEVNULL, stdout=log, stderr=log,
                start_new_session=True,
            )
        deadline = time.monotonic() + 8
        while not available():
            if process.poll() is not None or time.monotonic() >= deadline:
                raise SystemExit('Не удалось запустить предпросмотр. Подробности — в .digest-data/preview.log.')
            time.sleep(0.1)
    print('Предпросмотр готов: ' + URL)
    webbrowser.open(URL)


if __name__ == '__main__':
    main()
