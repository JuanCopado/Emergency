"""Export the complete outstanding review queue from generated guide content."""
import csv, json, sys
from pathlib import Path

base = Path(__file__).resolve().parent
def read(name):
    return json.loads((base / 'workbench' / (name + '.json')).read_text(encoding='utf8'))

def safe(value):
    return "'" + value if value.lstrip().startswith(('=', '+', '-', '@')) else value

source = read('source')
queue = []
for lang in read('manifest'):
    docs = read(lang)
    assert docs.keys() == source.keys()
    for guide, doc in docs.items():
        for i, (original, text, flags) in enumerate(zip(source[guide]['blocks'], doc['blocks'], doc['flags'], strict=True), 1):
            if flags:
                queue.append([lang, guide, i, ' '.join(flags), safe(original), safe(text)])
assert len(queue) == sum(s['flaggedBlocks'] for s in json.loads((base / 'audit-summary.json').read_text()).values())
with Path(sys.argv[1]).open('w', encoding='utf-8-sig', newline='') as out:
    writer = csv.writer(out, lineterminator=chr(10), quoting=csv.QUOTE_ALL)
    writer.writerow(['idioma','guia','bloque','alerta','original','borrador'])
    writer.writerows(queue)
print(len(queue), 'alerts in', len({r[1] for r in queue}), 'guides')
