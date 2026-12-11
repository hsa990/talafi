"""Merge a bilingual fragment {key.path: [en, ar]} into messages/en.json and messages/ar.json.
Usage: python3 scripts/i18n-merge.py fragment.json   (dev tool; keeps both catalogues key-aligned)"""
import json, sys, pathlib
root = pathlib.Path(__file__).resolve().parent.parent / 'messages'
frag = json.loads(pathlib.Path(sys.argv[1]).read_text())
for idx, lang in enumerate(['en', 'ar']):
    p = root / f'{lang}.json'
    d = json.loads(p.read_text()) if p.exists() else {}
    for k, v in frag.items():
        cur = d
        parts = k.split('.')
        for part in parts[:-1]:
            cur = cur.setdefault(part, {})
        cur[parts[-1]] = v[idx]
    p.write_text(json.dumps(d, ensure_ascii=False, indent=1, sort_keys=False) + '\n')
print('merged', len(frag), 'keys')
