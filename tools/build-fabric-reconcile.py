#!/usr/bin/env python3
"""Build the monthly fabric write-off reconcile SQL for SQL 1.xlsx.

Reads data.json (the app's export ledger: completedWOs.fabricExportedAt /
fabricExportFile) and the cutting log, embeds every exported write-off line
exactly as fabricWriteOffRows() wrote it, and writes
sage/fabric_writeoff_reconcile_<date>.sql. Run it, paste the SQL into
SQL 1.xlsx, read Sections 3 (missing), 5 (doubles) and 7 (per file).

    python3 tools/build-fabric-reconcile.py            # uses ./data.json + cutlog from GitHub
    python3 tools/build-fabric-reconcile.py --cutlog path/to/cutlog.json
"""
import json, math, re, sys, os, datetime, urllib.request, collections

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
CUTLOG_URL = 'https://raw.githubusercontent.com/Luke5446/Tibard-Cutlog/main/cutlog.json'
HIDE_CODES = {'LEATHERHIDE'}; HIDE_STEP = 0.5; HIDE_POOL_SINCE = '2026-12-23'   # mirrors the app

def sageref(r):
    r = re.sub(r'\s+', ' ', r or '').strip()
    return r if len(r) <= 20 else r[:20].strip()

def metres(f):
    return f['actual'] if f.get('actual') is not None else f.get('std')

def main():
    cut_path = None
    if '--cutlog' in sys.argv: cut_path = sys.argv[sys.argv.index('--cutlog') + 1]
    data = json.load(open(os.path.join(ROOT, 'data.json')))
    C = data['completedWOs']
    if cut_path: cl = json.load(open(cut_path))['entries']
    else:
        try: cl = json.load(urllib.request.urlopen(CUTLOG_URL))['entries']
        except Exception as e: print('cutting log not fetched (%s): cut-not-completed will read 0' % e); cl = []

    agg = {}
    for c in C:
        f = c.get('fabric')
        if not f or not c.get('fabricExportedAt') or c.get('fabricExportFile') == 'Sage - cutting sheet': continue
        def add(code, m):
            if not code or not m or m <= 0: return
            a = agg.setdefault((c['ref'], code, c['completed']), {'m': 0, 'file': c['fabricExportFile'], 'exp': c['fabricExportedAt']})
            a['m'] += m
        add(f.get('code'), metres(f))
        for x in f.get('extras') or []: add(x.get('code'), metres(x))
        # leather (23 Dec 2026): a record's file carries the running total's half
        # hides (hideFile), not the line's own fraction; a record with no mark
        # put no leather row in its file. Files before the count of 23 Dec 2026
        # carried the old half-a-hide-per-order figure.
        for k, q in (c.get('hideFile') or {}).items():
            a = agg.setdefault((c['ref'], k, c['completed']), {'m': 0, 'file': c['fabricExportFile'], 'exp': c['fabricExportedAt']}); a['hide'] = q
    # lines settled another way (e.g. a shelf count after a failed file): dropped so they stop showing as missing
    settled_path = os.path.join(HERE, 'fabric-reconcile-settled.json')
    settled = {(x['code'], x['wo']) for x in json.load(open(settled_path))} if os.path.exists(settled_path) else set()
    rows = []
    for (ref, code, date), a in agg.items():
        if (code, sageref(ref)) in settled: continue
        if code.upper() in HIDE_CODES:
            if 'hide' in a: q = a['hide']
            elif a['exp'] < HIDE_POOL_SINCE: q = math.ceil(a['m'] / HIDE_STEP - 1e-9) * HIDE_STEP
            else: continue
        else: q = round(a['m'] * 100) / 100
        rows.append((code, sageref(ref), date, q, a['file'], a['exp']))
    rows.sort(key=lambda r: (r[2], r[1], r[0]))
    esc = lambda s: s.replace("'", "''")
    chunks = []
    for i in range(0, len(rows), 900):
        vals = ",\n".join("  ('%s','%s','%s',%s,'%s','%s')" % (esc(r[0]), esc(r[1]), r[2], r[3], esc(r[4]), r[5]) for r in rows[i:i + 900])
        chunks.append("INSERT INTO #app (StockCode, WO, ActDate, Qty, ExportFile, ExportedAt) VALUES\n" + vals + ";")

    compref = {c['ref'] for c in C}
    cutlive = collections.defaultdict(float); opn = collections.defaultdict(float)
    for e in cl:
        if e.get('cutAt') and not e.get('cancelledAt') and e['ref'] not in compref and e.get('fabric'):
            cutlive[e['fabric']] += e.get('metres') or 0
    for c in C:
        f = c.get('fabric')
        if f and f.get('code') and not c.get('fabricExportedAt') and not c.get('fabricDismissedAt'): opn[f['code']] += metres(f) or 0
    pend = ["  ('%s',%s,%s)" % (esc(code), round(cutlive.get(code, 0), 2), round(opn.get(code, 0), 2)) for code in sorted(set(cutlive) | set(opn))]
    pend_sql = "INSERT INTO #pend (StockCode, CutNotCompleted, CompletedNotExported) VALUES\n" + ",\n".join(pend) + ";" if pend else ""

    today = datetime.date.today().isoformat()
    tpl = open(os.path.join(HERE, 'fabric-reconcile-template.sql')).read()
    out = tpl.replace('@@DATE@@', today).replace('--@@APP@@', "\n".join(chunks)).replace('--@@PEND@@', pend_sql)
    dest = os.path.join(ROOT, 'sage', 'fabric_writeoff_reconcile_%s.sql' % today)
    open(dest, 'w').write(out)
    print('%d export lines, %d fabrics -> %s' % (len(rows), len({r[0] for r in rows}), os.path.relpath(dest, ROOT)))

if __name__ == '__main__': main()
