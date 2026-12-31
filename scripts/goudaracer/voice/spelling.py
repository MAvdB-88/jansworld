"""
The old spelling of the books as a voice of today should say it. Only for the ear: the book keeps its own spelling.

    python spelling.py [book id ...]        shows every word that is changed, to check by eye
"""
import json, re, sys
from pathlib import Path

WORDS = {
    'zoo': 'zo', 'zoo’n': "zo'n", "zoo'n": "zo'n", 'den': 'de', 'eene': 'ene', 'eenen': 'een', "'t": 'het', "'k": 'ik', "'s": 's',
    'zeide': 'zei', 'zekeren': 'zekere', 'volgenden': 'volgende', 'heelen': 'hele', 'er': 'er',
}
# Here the two vowels stand at the end of the first part of the word
WHOLE = re.compile(r'^(voor|door|mee(?!n(en|ing|t|de)|r)|twee|zee|vee|thee|na|over)', re.I)


def core(w):
    low = w.lower()
    if low in WORDS:
        new = WORDS[low]
    else:
        new = w
        new = re.sub(r'^zoo(?!n|m|g|l|i)', 'zo', new, flags=re.I)
        if not WHOLE.match(new):
            new = re.sub(r'([aeou])\1(?=[bdfgklmnprstvwz](e|ig|ing))', r'\1', new)
        new = re.sub(r'ssch', 'ss', new)
        new = re.sub(r'([Mm])ensch', r'\1ens', new)
        new = re.sub(r'([VvWw])isch', r'\1is', new)
        new = re.sub(r'([Vv])leesch', r'\1lees', new)
        new = re.sub(r'(?<=[a-hj-z])sch(?=(en|e)?$)', 's', new)
        return new
    return new[0].upper() + new[1:] if w.lstrip("'")[:1].isupper() else new


def modern(word, before=''):
    w = re.sub(r'[«»„“”"_()\[\]]', '', word).replace('’', "'")
    w = re.sub(r'^[—–-]+', '', w)
    w = re.sub(r'[—–]+', ', ', w)
    w = re.sub(r'\.{2,}', '…', w)
    if not re.search(r'\w', w):
        return ''
    m = re.match(r"^('(?:t|k|s)|[^\W\d_](?:[\w'’-]*[\w])?)(.*)$", w, re.I)
    return core(m[1]) + m[2] if m else w


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8')
    books = json.loads((Path(__file__).parents[3] / 'public/goudaracer/books.json').read_text('utf-8'))
    changed = {}
    for b in books:
        if sys.argv[1:] and b['id'] not in sys.argv[1:]:
            continue
        for p in b['text']:
            for w in p.split() if isinstance(p, str) else []:
                bare = re.sub(r'^\W+(?=\w)|\W+$', '', w)
                new = re.sub(r'\W+$', '', modern(w))
                if new.lower() != bare.lower():
                    changed[bare.lower()] = new.lower()
    print(len(changed), '; '.join(f'{a} > {b}' for a, b in sorted(changed.items())))
