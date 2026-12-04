"""Check source links and suppressed toolbar in the two exported PDF sets."""
from collections import Counter
from pathlib import Path
from urllib.parse import urlsplit
import json
import sys
import pypdfium2 as pdf

root = Path(__file__).resolve().parent
workbench = root / "workbench"
sources = json.loads((root.parents[1] / "app/src/clinical-guides/reviewConflicts.json").read_text(encoding="utf8"))
languages = json.loads((workbench / "manifest.json").read_text(encoding="utf8"))
assert len(languages) == 14 and len(sources) == 5
checked = 0
for lang in languages:
    for key, links in sources.items():
        domains = Counter(urlsplit(v).hostname for v in links.values())
        for base, prefix in [(sys.argv[1], "QA-"), (sys.argv[2], "")]:
            path = Path(base) / lang / (prefix + key + ".pdf")
            doc = pdf.PdfDocument(path)
            try:
                text = " ".join(doc[i].get_textpage().get_text_bounded() for i in range(len(doc)))
            finally:
                doc.close()
            assert "↓ JSON" not in text, path
            for domain, count in domains.items():
                assert text.count(domain) >= count, (path, domain, count)
            checked += 1
print(checked, "PDFs checked")
