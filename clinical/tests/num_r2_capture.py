"""Capture real recognize() and real loopback HTTP for the independent synthetic annex."""
import http.client
import json
from pathlib import Path
import sys
import threading

from clinical_note_api import make_server
from therapeutic_flow import recognize
from test_numeric_therapy_weight_f1 import body


def capture(target):
    cases = json.loads((Path(__file__).parent / 'fixtures/narrative-measurement-cases.json').read_text(encoding='utf-8'))['audit']
    server = make_server(ui_port=5173)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    rows = []
    try:
        for case in cases:
            text = case['text']
            try:
                value = recognize(text)
                result = {k: value[k] for k in ['weight_kg', 'age_years', 'requested_dose_mcg_min', 'ambiguities']}
            except ValueError as error:
                result = {'error': getattr(error, 'code', type(error).__name__)}
            client = http.client.HTTPConnection('127.0.0.1', server.server_port, timeout=10)
            try:
                client.request('POST', '/api/clinical-note/therapy/flow', json.dumps(body(None, text)), {
                    'Content-Type': 'application/json', 'Origin': 'http://127.0.0.1:5173',
                    'X-Emergency-Local-Token': server.clinical_session_token})
                response = client.getresponse()
                data = json.load(response)
                context = (data.get('plan') or {}).get('context', {})
                result['http'] = {'status': response.status, 'error': data.get('error_code'), 'blocked': data.get('blocked'),
                                  'weight': context.get('weight_kg'), 'age': context.get('age_years')}
            finally:
                client.close()
            rows.append({'n': case['n'], 'text': text, 'server': result})
    finally:
        server.shutdown()
        server.server_close()
    Path(target).write_text(json.dumps(rows, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')


if __name__ == '__main__':
    capture(sys.argv[1])
