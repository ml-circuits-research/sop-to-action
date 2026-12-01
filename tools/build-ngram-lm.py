#!/usr/bin/env python3
"""Offline deterministic n-gram fluency LM builder (no neural LM, no npm deps).

Trains an *interpolated Modified Kneser-Ney* n-gram language model (default order 3) over
sop-to-action text: Dolly-15k replies (held-out split bucket 0 excluded), the text-bearing
values of the `.sop` knowledge shards, and the read-only English language world shards.
The model is written to a compact SQLite file that `eval/metrics/fluency.mjs` reads with
`node:sqlite`, so the JS scorer is a pure lookup + the KN formula.

DETERMINISM
    Identical inputs + identical flags => byte-identical tables (the one exception is
    `lm_meta.built_at`, a wall-clock string; the determinism test skips it). Every set is
    iterated in sorted order, vocabulary ties break on the token string, and no randomness is
    used. `--seed` is recorded in `lm_meta.seed` for provenance (no sampling happens).

WIRE PARSER
    `tokenize_sop` / `read_val` / `parse_sop` below are a stdlib-only port of
    `src/core/sop.mjs` (same grammar: `@id type key=value ...`, `#` line comments, JSON-quoted
    strings), i.e. the same wire-parser approach the VSA builder uses. Values for the
    text-bearing keys only (question/answer/summary/lead_fact/detail_fact/gloss/text) feed
    the LM — metadata, refs and numeric slots do not.

FORMULA (identical text in eval/metrics/fluency.mjs and docs/design/fluency-metrics.md)
    Tokens: lowercase ASCII, keep [a-z0-9] and every codepoint > 127, split on everything else;
    digit-only tokens become `<num>`; tokens outside the capped vocabulary become `<unk>`.
    Sentences are padded on the left with two `<s>`; scoring predicts every word plus `</s>`.

    Let cc1(w)      = #distinct w' with c(w',w) > 0            (unigram continuation count)
        cc2(w1,w2)  = #distinct w0 with c(w0,w1,w2) > 0        (bigram continuation count;
                      for w1 = <s> nothing precedes, so cc2 degenerates to the raw bigram count)
        c1(w)       = raw unigram count
        c2(w1,w2)   = raw bigram count                      (stored as lm_bigram.count)
        C2(w1)      = sum over w2 of cc2(w1,w2)             (stored as lm_unigram.ctotal)
        CT(w1,w2)   = sum over w3 of c3(w1,w2,w3)           (stored as lm_bigram.ctotal)
        D_k         = modified-KN discount for counts == k, from the count-of-counts
        N_k(ctx)    = # of continuations of ctx with count k  (stored as n1/n2/n3, n3 = "3 or more")

    p1(w)        = cc1(w) / sum_v cc1(v)
    p2(w2|w1)    = (max(cc2(w1,w2) - D(cc2), 0) + G2(w1) * p1(w2)) / C2(w1)
        G2(w1)   = D1*N1(w1) + D2*N2(w1) + D3*N3(w1)      (over cc2 counts of context w1)
        C2(w1)==0 -> p2 = p1(w2)
    p3(w3|w1w2)  = (max(c3 - D(c3), 0) + G3(w1,w2) * p2(w3|w2)) / CT(w1,w2)
        G3(w1,w2)= D1*N1 + D2*N2 + D3*N3                  (over c3 counts of context w1w2)
        CT(w1,w2)==0 -> p3 = p2(w3|w2)

    Order mixing (fixed weights, --mix, stored as lm_meta.mix_w1..3):
        p(w3|w1w2)  = w3*p3 + w2*p2 + w1*p1     (default 0.6 / 0.3 / 0.1)
    A sparse trigram model over-penalizes an unseen top-order continuation, so the top order is
    MIXED with the lower orders instead of replacing them.

    Per sentence:  ppl = exp( -sum_i log p(w_i | context) / n_predicted ).
    Per reply:     ppl = exp( -sum log p / sum n_predicted )  (length-weighted, sentence-safe).
    The trainer also stores lm_meta.train_ppl, the LM's own corpus self-perplexity: the policy
    file expresses its anchors as multiples of it, so retraining rescales the thresholds.
    The 0-10 mapping itself lives in knowledge/rules/eval/metrics-fluency.sop, never here.

Usage
    python3 tools/build-ngram-lm.py \
        --dolly .cache/datasets/databricks-dolly-15k.jsonl \
        --knowledge knowledge/ \
        --skw /home/salboaie/work/sopworlds/sop-knowledge-worlds/docs/worlds/w.lang.en \
        --out build/fluency-lm.sqlite --order 3 --vocab 25000 --seed sop-stars-v1
"""

import argparse
import hashlib
import json
import math
import os
import re
import sqlite3
import sys
import time
from collections import defaultdict

# ---------------------------------------------------------------------------
# SOP Lang v1.1 wire parser (port of src/core/sop.mjs, stdlib only)
# ---------------------------------------------------------------------------

ID_RE = re.compile(r'^[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_][A-Za-z0-9_-]*)*$')
WS = ' \t\r\n\x0b\x0c'


def _skip_ws(s, i, n):
    while i < n and s[i] in WS:
        i += 1
    return i


def _read_quoted(s, i, n):
    """Return index just past the closing quote of the JSON string starting at s[i] == '"'."""
    i += 1
    while i < n and s[i] != '"':
        if s[i] == '\\' and i + 1 < n:
            i += 2
        else:
            i += 1
    if i >= n:
        raise SyntaxError('unterminated string in .sop text')
    return i + 1


def tokenize_sop(text):
    tokens = []
    s = str(text or '')
    i, n = 0, len(s)
    while i < n:
        i = _skip_ws(s, i, n)
        if i >= n:
            break
        if s[i] == '#':
            while i < n and s[i] not in '\r\n':
                i += 1
            continue
        if s[i] == '@':
            start = i
            while i < n and s[i] not in WS:
                i += 1
            tokens.append(s[start:i])
            continue
        if s[i] == '"':
            start = i
            i = _read_quoted(s, i, n)
            tokens.append(s[start:i])
            continue
        start = i
        while i < n and s[i] not in WS and s[i] != '=':
            i += 1
        if i < n and s[i] == '=':
            i += 1
            if i < n and s[i] == '"':
                i = _read_quoted(s, i, n)
            else:
                while i < n and s[i] not in WS:
                    i += 1
        tokens.append(s[start:i])
    return tokens


def read_val(token):
    """Decode one SOP value token into (kind, value)."""
    if token.startswith('"'):
        return ('string', json.loads(token))
    if token.startswith('$'):
        return ('ref', token[1:])
    if token.startswith('?'):
        return ('var', token[1:])
    return ('atom', token)


def parse_sop(text):
    """Parse SOP text into [{id, type, attrs: {key: [raw_token, ...]}}] (see src/core/sop.mjs)."""
    tokens = tokenize_sop(text)
    wires = []
    i = 0
    while i < len(tokens):
        id_tok = tokens[i]
        i += 1
        if not id_tok.startswith('@'):
            raise SyntaxError('expected @id declaration, got "%s"' % id_tok)
        wire_id = id_tok[1:]
        if not ID_RE.match(wire_id):
            raise SyntaxError('invalid wire identifier "%s"' % wire_id)
        if i >= len(tokens):
            raise SyntaxError('missing wire type after "@%s"' % wire_id)
        wire_type = tokens[i]
        i += 1
        if not ID_RE.match(wire_type):
            raise SyntaxError('invalid wire type "%s" on "@%s"' % (wire_type, wire_id))
        attrs = {}
        while i < len(tokens) and not tokens[i].startswith('@'):
            entry = tokens[i]
            i += 1
            eq = entry.find('=')
            if eq <= 0:
                raise SyntaxError('expected key=value entry on "@%s", got "%s"' % (wire_id, entry))
            key = entry[:eq]
            if not ID_RE.match(key):
                raise SyntaxError('invalid key "%s" on "@%s"' % (key, wire_id))
            attrs.setdefault(key, []).append(entry[eq + 1:])
        wires.append({'id': wire_id, 'type': wire_type, 'attrs': attrs})
    return wires


# ---------------------------------------------------------------------------
# Tokenizer + sentence splitter (mirrored exactly in eval/metrics/fluency.mjs)
# ---------------------------------------------------------------------------

TEXT_KEYS = ('question', 'answer', 'summary', 'lead_fact', 'detail_fact', 'gloss', 'text')
SENT_SPLIT = ('.', '!', '?', '\n')
SENT_END = tuple(ord(c) for c in SENT_SPLIT)


# Unicode punctuation that must separate tokens instead of becoming tokens of their own
# (dashes, curly quotes, ellipsis, nbsp). Mirrored exactly in eval/metrics/fluency.mjs.
PUNCT_ONLY = ((0x2000, 0x206F), (0x00A0, 0x00A0), (0x00AB, 0x00BB))


def is_punct_only(o):
    for lo, hi in PUNCT_ONLY:
        if lo <= o <= hi:
            return True
    return False


def tokenize(text):
    out = []
    cur = []
    for ch in str(text or ''):
        o = ord(ch)
        if 65 <= o <= 90:                       # A-Z -> a-z
            cur.append(chr(o + 32))
        elif 97 <= o <= 122 or 48 <= o <= 57:   # a-z 0-9
            cur.append(ch)
        elif o > 127 and not is_punct_only(o):  # keep non-ASCII letters as-is
            cur.append(ch)
        else:
            if cur:
                out.append(''.join(cur))
                cur = []
    if cur:
        out.append(''.join(cur))
    # digit-only tokens collapse to <num> so raw numbers do not eat the vocabulary
    return ['<num>' if all(48 <= ord(c) <= 57 for c in t) else t for t in out]


def split_sentences(text):
    """Split on . ! ? and newlines; return token lists with >= 1 token."""
    parts = []
    cur = []
    for ch in str(text or ''):
        if ord(ch) in SENT_END:
            parts.append(''.join(cur))
            cur = []
        else:
            cur.append(ch)
    parts.append(''.join(cur))
    return [t for t in (tokenize(p) for p in parts) if t]


# ---------------------------------------------------------------------------
# Corpora
# ---------------------------------------------------------------------------

def dolly_bucket(question):
    h = hashlib.sha256(str(question).strip().lower().encode('utf-8')).hexdigest()[:8]
    return int(h, 16) % 10


def sop_texts(path):
    """Yield raw text values of the text-bearing keys of every wire in one .sop file."""
    try:
        with open(path, 'r', encoding='utf-8') as fh:
            wires = parse_sop(fh.read())
    except (SyntaxError, UnicodeDecodeError) as err:
        print('  ! skip %s (%s)' % (path, err), file=sys.stderr)
        return
    for w in wires:
        for key in TEXT_KEYS:
            for raw in w['attrs'].get(key, ()):
                try:
                    kind, val = read_val(raw)
                except (ValueError, SyntaxError):
                    continue
                if kind in ('string', 'atom') and val:
                    yield val


def iter_sop_files(root):
    for dirpath, dirnames, filenames in os.walk(root):
        dirnames.sort()
        for name in sorted(filenames):
            if name.endswith('.sop'):
                yield os.path.join(dirpath, name)


def corpus_sentences(args):
    """Yield (sentence_tokens, source) in a deterministic order."""
    if args.dolly and os.path.exists(args.dolly):
        with open(args.dolly, 'r', encoding='utf-8') as fh:
            rows = [json.loads(line) for line in fh if line.strip()]
        for row in rows:
            if dolly_bucket(row.get('instruction', '')) == 0:
                continue                       # bucket 0 = locked held-out eval split
            reply = row.get('response') or ''
            for sent in split_sentences(reply):
                yield sent, 'dolly'
            reply_tokens = tokenize(reply)
            if reply_tokens:
                yield reply_tokens, 'dolly-reply'
            if 0 < len(reply_tokens) <= args.short_max:
                yield reply_tokens, 'dolly-short'
    if args.knowledge and os.path.isdir(args.knowledge):
        for path in iter_sop_files(args.knowledge):
            for text in sop_texts(path):
                for sent in split_sentences(text):
                    yield sent, 'knowledge'
    if args.skw and os.path.isdir(args.skw):
        for path in iter_sop_files(args.skw):
            for text in sop_texts(path):
                for sent in split_sentences(text):
                    yield sent, 'skw'


def is_heldout(tokens, pct):
    if pct <= 0:
        return False
    joined = ' '.join(tokens)
    h = hashlib.sha256((SENTINEL + joined).encode('utf-8')).hexdigest()[:8]
    return int(h, 16) % 100 < pct


SENTINEL = 'sop-stars-v1:lm-holdout:'


# ---------------------------------------------------------------------------
# Modified Kneser-Ney discounts
# ---------------------------------------------------------------------------

def kn_discounts(count_of_counts, label):
    """Y = n1/(n1+2n2); D1 = 1-2Y n2/n1, D2 = 2-3Y n3/n2, D3 = 3-4Y n4/n3 (Chen-Goodman)."""
    n1, n2, n3, n4 = count_of_counts[1], count_of_counts[2], count_of_counts[3], count_of_counts[4]
    if n1 == 0 or n2 == 0:
        print('  ! %s: too few singleton counts, falling back to fixed discounts' % label,
              file=sys.stderr)
        return (0.5, 1.0, 1.5)
    y = n1 / (n1 + 2.0 * n2)
    d1 = 1.0 - 2.0 * y * (n2 / n1)
    d2 = 2.0 - 3.0 * y * (n3 / n2) if n3 else 1.0
    d3 = 3.0 - 4.0 * y * (n4 / n3) if n3 and n4 else 1.5
    # keep the discounts in the valid (0, k] range even on tiny corpora
    # keep the discounts ordered and inside (0, k] even when a tiny corpus gives a wild estimate
    d1 = min(max(d1, 0.05), 0.95)
    d2 = min(max(d2, d1 + 0.05), 2.0)
    d3 = min(max(d3, d2 + 0.05), 3.0)
    return (round(d1, 6), round(d2, 6), round(d3, 6))


def discount_for(count, discounts):
    if count >= 3:
        return discounts[2]
    if count == 2:
        return discounts[1]
    return discounts[0]


# ---------------------------------------------------------------------------
# Training
# ---------------------------------------------------------------------------

BOS, EOS, UNK, NUM = '<s>', '</s>', '<unk>', '<num>'
SPECIAL = (BOS, EOS, UNK, NUM)


def build_vocab(sentences, cap):
    counts = defaultdict(int)
    for toks in sentences:
        for t in toks:
            counts[t] += 1
    ordered = sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))
    vocab = set(SPECIAL)
    for tok, _ in ordered:
        if len(vocab) >= cap:
            break
        vocab.add(tok)
    return vocab, len(counts)


def map_tokens(toks, vocab):
    return [t if t in vocab else UNK for t in toks]


def padded(toks):
    return [BOS, BOS] + toks + [EOS]


def train_ngram(sentences, vocab):
    """Return uni/bi/tri count dicts over the mapped token stream."""
    uni = defaultdict(int)
    bi = defaultdict(int)
    tri = defaultdict(int)
    for toks in sentences:
        seq = padded(map_tokens(toks, vocab))
        for i in range(1, len(seq)):
            bi[(seq[i - 1], seq[i])] += 1
            uni[seq[i]] += 1
            if i >= 2:
                tri[(seq[i - 2], seq[i - 1], seq[i])] += 1
    return uni, bi, tri


def cc_and_counts(uni, bi, tri):
    """Continuation counts + count-of-counts for the KN interpolation."""
    cc1 = defaultdict(int)
    for (w1, w2) in bi:
        cc1[w2] += 1                    # distinct predecessors, start context included
    cc2 = defaultdict(int)
    for (w0, w1, w2) in tri:
        cc2[(w1, w2)] += 1
    # nothing precedes <s>, so for the sentence-start context the continuation count
    # degenerates to the raw bigram count (otherwise p(first word) would be ~0).
    for (w1, w2), c in bi.items():
        if w1 == BOS:
            cc2[(w1, w2)] = c
    ctotal_bg = defaultdict(int)   # C2(w1) = sum_w2 cc2(w1,w2)
    for (w1, w2), c in cc2.items():
        ctotal_bg[w1] += c
    ctotal_tg = defaultdict(int)   # CT(w1,w2) = sum_w3 c3(w1,w2,w3)
    n1 = defaultdict(int)
    n2 = defaultdict(int)
    n3 = defaultdict(int)
    for (w1, w2, _w3), c in tri.items():
        ctotal_tg[(w1, w2)] += c
        if c == 1:
            n1[(w1, w2)] += 1
        elif c == 2:
            n2[(w1, w2)] += 1
        else:
            n3[(w1, w2)] += 1
    bn1 = defaultdict(int)
    bn2 = defaultdict(int)
    bn3 = defaultdict(int)
    for (w1, w2), c in cc2.items():
        if c == 1:
            bn1[w1] += 1
        elif c == 2:
            bn2[w1] += 1
        else:
            bn3[w1] += 1
    return {
        'cc1': cc1, 'cc2': cc2,
        'ctotal_bg': ctotal_bg, 'ctotal_tg': ctotal_tg,
        'tn1': n1, 'tn2': n2, 'tn3': n3,
        'bn1': bn1, 'bn2': bn2, 'bn3': bn3,
    }


def count_of_counts(counts):
    coc = defaultdict(int)
    for c in counts.values():
        coc[min(c, 4)] += 1
    return coc


def kn_p1(w, m):
    """Continuation-unigram probability p1(w) (see the formula block at the top)."""
    return m['cc1'].get(w, 0) / (m['z1'] or 1.0)


def kn_p2(w1, w2, m):
    """Interpolated KN bigram p2(w2|w1) over continuation counts."""
    cc2, cap, d_bg = m['cc2'], m['ctotal_bg'].get(w1, 0), m['disc_bg']
    p1 = kn_p1(w2, m)
    if cap <= 0:
        return p1
    # gamma is a COUNT-mass (D1*N1 + D2*N2 + D3*N3); only the whole numerator is
    # divided by the context total, otherwise the interpolation would square the shrink.
    g2 = (d_bg[0] * m['bn1'].get(w1, 0) + d_bg[1] * m['bn2'].get(w1, 0)
          + d_bg[2] * m['bn3'].get(w1, 0))
    c2cc = cc2.get((w1, w2), 0)
    return (max(c2cc - discount_for(c2cc, d_bg), 0.0) + g2 * p1) / cap


def interpolated_logprob(w1, w2, w3, m):
    """Reference implementation of the formula documented at the top of this file.

    Final probability = w3*p3_kn + w2*p2 + w1*p1 (fixed order-mixing weights): a sparse trigram
    model over-penalizes an unseen top-order continuation, so the top order is mixed with the
    lower orders instead of replacing them.
    """
    tri, d_tg = m['tri'], m['disc_tg']
    w1mix, w2mix, w3mix = m['mix']
    p1 = kn_p1(w3, m)
    p2 = kn_p2(w1, w2, m)
    p3 = p2
    ct = m['ctotal_tg'].get((w1, w2), 0)
    if ct > 0:
        g3 = (d_tg[0] * m['tn1'].get((w1, w2), 0) + d_tg[1] * m['tn2'].get((w1, w2), 0)
              + d_tg[2] * m['tn3'].get((w1, w2), 0))
        c3 = tri.get((w1, w2, w3), 0)
        p3 = (max(c3 - discount_for(c3, d_tg), 0.0) + g3 * p2) / ct
    return math.log(max(w3mix * p3 + w2mix * p2 + w1mix * p1, 1e-12))


def heldout_perplexity(heldout, m):
    total_logp = 0.0
    total_n = 0
    for toks in heldout:
        seq = [BOS, BOS] + [t if t in m['vocab'] else UNK for t in toks] + [EOS]
        for i in range(2, len(seq)):
            total_logp += interpolated_logprob(seq[i - 2], seq[i - 1], seq[i], m)
            total_n += 1
    if total_n == 0:
        return float('nan'), 0
    return math.exp(-total_logp / total_n), total_n


def corpus_self_ppl(sentences, m, sample_step):
    """Perplexity of the LM over its own corpus (a deterministic sample of every Nth sentence).

    This is the anchor the policy ratios are expressed against: `ppl_ok_ratio * train_ppl`, so a
    retrained LM rescales without touching a single threshold.
    """
    total_logp = 0.0
    total_n = 0
    used = 0
    for idx, toks in enumerate(sentences):
        if idx % sample_step:
            continue
        seq = padded(map_tokens(toks, m['vocab']))
        for i in range(2, len(seq)):
            total_logp += interpolated_logprob(seq[i - 2], seq[i - 1], seq[i], m)
            total_n += 1
        used += 1
    if total_n == 0:
        return float('nan'), 0, 0
    return math.exp(-total_logp / total_n), total_n, used


def len_stats(sentences):
    """Reply length distribution per bucket (0-4, 5-8, 9-14, 15-24, 25+) over Dolly replies.

    An empty bucket borrows the whole-corpus mean/sd (so `lenZ` stays sane for a boundary the
    corpus never produced) and keeps count=0 so the caller can see it was borrowed.
    """
    bounds = ((0, 4), (5, 8), (9, 14), (15, 24), (25, 10 ** 9))
    buckets = [[] for _ in bounds]
    for toks in sentences:
        n = len(toks)
        for idx, (lo, hi) in enumerate(bounds):
            if lo <= n <= hi:
                buckets[idx].append(n)
                break
    all_vals = [len(t) for t in sentences]
    if all_vals:
        g_mean = sum(all_vals) / float(len(all_vals))
        g_var = sum((v - g_mean) ** 2 for v in all_vals) / float(len(all_vals))
        g_sd = max(math.sqrt(g_var), 0.5)
    else:
        g_mean, g_sd = 5.0, 0.5
    rows = []
    for idx, ((lo, hi), vals) in enumerate(zip(bounds, buckets)):
        if not vals:
            rows.append((idx, lo, hi, round(g_mean, 6), round(g_sd, 6), 0))
            continue
        mean = sum(vals) / float(len(vals))
        var = sum((v - mean) ** 2 for v in vals) / float(len(vals))
        rows.append((idx, lo, hi, round(mean, 6), round(max(math.sqrt(var), 0.5), 6), len(vals)))
    return rows


# ---------------------------------------------------------------------------
# SQLite output
# ---------------------------------------------------------------------------

DDL = """
CREATE TABLE lm_meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE lm_unigram (
  tok TEXT PRIMARY KEY,
  logprob REAL,
  count INTEGER NOT NULL,
  cont INTEGER NOT NULL,
  ctotal INTEGER NOT NULL,
  n1 INTEGER NOT NULL,
  n2 INTEGER NOT NULL,
  n3 INTEGER NOT NULL
);
CREATE TABLE lm_bigram (
  w1 TEXT NOT NULL,
  w2 TEXT NOT NULL,
  logprob REAL,
  count INTEGER NOT NULL,
  cont INTEGER NOT NULL,
  ctotal INTEGER NOT NULL,
  n1 INTEGER NOT NULL,
  n2 INTEGER NOT NULL,
  n3 INTEGER NOT NULL,
  PRIMARY KEY (w1, w2)
) WITHOUT ROWID;
CREATE TABLE lm_trigram (
  w1 TEXT NOT NULL,
  w2 TEXT NOT NULL,
  w3 TEXT NOT NULL,
  logprob REAL,
  count INTEGER NOT NULL,
  PRIMARY KEY (w1, w2, w3)
) WITHOUT ROWID;
CREATE TABLE lm_short_unigram (
  tok TEXT PRIMARY KEY,
  logprob REAL,
  count INTEGER NOT NULL,
  cont INTEGER NOT NULL,
  ctotal INTEGER NOT NULL,
  n1 INTEGER NOT NULL,
  n2 INTEGER NOT NULL,
  n3 INTEGER NOT NULL
);
CREATE TABLE lm_short_bigram (
  w1 TEXT NOT NULL,
  w2 TEXT NOT NULL,
  logprob REAL,
  count INTEGER NOT NULL,
  cont INTEGER NOT NULL,
  ctotal INTEGER NOT NULL,
  n1 INTEGER NOT NULL,
  n2 INTEGER NOT NULL,
  n3 INTEGER NOT NULL,
  PRIMARY KEY (w1, w2)
) WITHOUT ROWID;
CREATE TABLE lm_len_stats (
  bucket INTEGER PRIMARY KEY,
  lo INTEGER NOT NULL,
  hi INTEGER NOT NULL,
  mean REAL NOT NULL,
  sd REAL NOT NULL,
  count INTEGER NOT NULL
);
"""


def write_lm(path, meta, rows):
    if os.path.exists(path):
        os.remove(path)
    parent = os.path.dirname(os.path.abspath(path))
    if parent:
        os.makedirs(parent, exist_ok=True)
    db = sqlite3.connect(path)
    try:
        db.executescript(DDL)
        db.executemany('INSERT INTO lm_meta(key,value) VALUES(?,?)',
                       sorted((k, str(v)) for k, v in meta.items()))
        db.executemany('INSERT INTO lm_unigram(tok,logprob,count,cont,ctotal,n1,n2,n3) '
                       'VALUES(?,?,?,?,?,?,?,?)', rows['unigram'])
        db.executemany('INSERT INTO lm_bigram(w1,w2,logprob,count,cont,ctotal,n1,n2,n3) '
                       'VALUES(?,?,?,?,?,?,?,?,?)', rows['bigram'])
        db.executemany('INSERT INTO lm_trigram(w1,w2,w3,logprob,count) VALUES(?,?,?,?,?)',
                       rows['trigram'])
        db.executemany('INSERT INTO lm_short_unigram(tok,logprob,count,cont,ctotal,n1,n2,n3) '
                       'VALUES(?,?,?,?,?,?,?,?)', rows['short_unigram'])
        db.executemany('INSERT INTO lm_short_bigram(w1,w2,logprob,count,cont,ctotal,n1,n2,n3) '
                       'VALUES(?,?,?,?,?,?,?,?,?)', rows['short_bigram'])
        db.executemany('INSERT INTO lm_len_stats(bucket,lo,hi,mean,sd,count) VALUES(?,?,?,?,?,?)',
                       rows['len_stats'])
        db.commit()
    finally:
        db.close()


def main(argv=None):
    ap = argparse.ArgumentParser(description='Build the offline MKN n-gram fluency LM (sqlite).')
    ap.add_argument('--dolly', default='.cache/datasets/databricks-dolly-15k.jsonl',
                    help='Dolly-15k jsonl (response field, buckets 1-9)')
    ap.add_argument('--knowledge', default='knowledge/', help='sop-to-action .sop knowledge tree')
    ap.add_argument('--skw', default='',
                    help='read-only English language world shards (w.lang.en)')
    ap.add_argument('--out', default='build/fluency-lm.sqlite')
    ap.add_argument('--order', type=int, default=3)
    ap.add_argument('--vocab', type=int, default=25000)
    ap.add_argument('--seed', default='sop-stars-v1')
    ap.add_argument('--short-max', type=int, default=12,
                    help='max tokens of a "short reply" for the dialogue LM')
    ap.add_argument('--train-ppl-step', type=int, default=20,
                    help='sample every Nth training sentence for the corpus self-perplexity anchor')
    ap.add_argument('--mix', default='0.1,0.3,0.6',
                    help='fixed order-mixing weights w1,w2,w3 (documented choice; the third is '
                         'the top order)')
    ap.add_argument('--heldout-pct', type=int, default=1,
                    help='percent of training sentences held out for the perplexity estimate')
    args = ap.parse_args(argv)
    args.mix = tuple(float(x) for x in str(args.mix).split(','))
    if len(args.mix) != 3:
        ap.error('--mix expects three comma-separated weights, e.g. 0.1,0.3,0.6')
    if args.order != 3:
        print('! this trainer implements order 3 (trigram); --order is recorded only',
              file=sys.stderr)

    t0 = time.time()

    # Pass 1: unigram vocabulary over everything except the holdout split and short replies.
    vocab_counts = defaultdict(int)
    n_sent = 0
    for toks, src in corpus_sentences(args):
        if src in ('dolly-short', 'dolly-reply'):
            continue
        if is_heldout(toks, args.heldout_pct):
            continue
        n_sent += 1
        for t in toks:
            vocab_counts[t] += 1
    ordered = sorted(vocab_counts.items(), key=lambda kv: (-kv[1], kv[0]))
    vocab = set(SPECIAL)
    for tok, _ in ordered:
        if len(vocab) >= args.vocab:
            break
        vocab.add(tok)

    # Pass 2: n-gram counts + short-reply LM + held-out sentences + length stats.
    uni = defaultdict(int)
    bi = defaultdict(int)
    tri = defaultdict(int)
    short_uni = defaultdict(int)
    short_bi = defaultdict(int)
    heldout = []
    reply_lengths = []
    seen_sources = defaultdict(int)
    for toks, src in corpus_sentences(args):
        if src == 'dolly-reply':
            reply_lengths.append(toks)     # length distribution over every Dolly reply
            continue
        if src == 'dolly-short':
            seq = padded(map_tokens(toks, vocab))
            for i in range(1, len(seq)):
                short_bi[(seq[i - 1], seq[i])] += 1
                short_uni[seq[i]] += 1
            continue
        if is_heldout(toks, args.heldout_pct):
            heldout.append(toks)
            continue
        seen_sources[src] += 1
        seq = padded(map_tokens(toks, vocab))
        for i in range(1, len(seq)):
            bi[(seq[i - 1], seq[i])] += 1
            uni[seq[i]] += 1
            if i >= 2:
                tri[(seq[i - 2], seq[i - 1], seq[i])] += 1

    kn = cc_and_counts(uni, bi, tri)
    coc_tg = count_of_counts(tri)
    coc_bg = count_of_counts(kn['cc2'])
    disc_tg = kn_discounts(coc_tg, 'trigram')
    disc_bg = kn_discounts(coc_bg, 'bigram')

    # short-reply LM: bigram level is the top order, so discounts come from its raw counts
    short_cc1 = defaultdict(int)
    for (w1, w2) in short_bi:
        short_cc1[w2] += 1
    short_coc = count_of_counts(short_bi)
    disc_short = kn_discounts(short_coc, 'short-bigram')
    short_ctx_total = defaultdict(int)
    for (w1, w2), c in short_bi.items():
        short_ctx_total[w1] += c
    short_n1 = defaultdict(int)
    short_n2 = defaultdict(int)
    short_n3 = defaultdict(int)
    for (w1, w2), c in short_bi.items():
        if c == 1:
            short_n1[w1] += 1
        elif c == 2:
            short_n2[w1] += 1
        else:
            short_n3[w1] += 1

    # <unk> is the backstop for every out-of-vocabulary token: give it one pseudo-continuation
    # so an unseen word costs a finite, OOV-sized surprise instead of -log(1e-12).
    if kn['cc1'].get(UNK, 0) < 1:
        kn['cc1'][UNK] = 1
    if short_cc1.get(UNK, 0) < 1:
        short_cc1[UNK] = 1
    z1 = float(sum(kn['cc1'].values())) or 1.0
    z1_short = float(sum(short_cc1.values())) or 1.0
    model = {
        'uni': uni, 'bi': bi, 'tri': tri,
        'cc1': kn['cc1'], 'cc2': kn['cc2'],
        'ctotal_bg': kn['ctotal_bg'], 'ctotal_tg': kn['ctotal_tg'],
        'tn1': kn['tn1'], 'tn2': kn['tn2'], 'tn3': kn['tn3'],
        'bn1': kn['bn1'], 'bn2': kn['bn2'], 'bn3': kn['bn3'],
        'disc_tg': disc_tg, 'disc_bg': disc_bg, 'z1': z1, 'vocab': vocab,
        'mix': args.mix,
    }
    ppl, ppl_tokens = heldout_perplexity(heldout, model)

    # Corpus self-perplexity anchor: every deterministic Nth training sentence keeps this cheap
    # (a 2.9M-token corpus samples down to a few thousand sentences).
    train_sentences = []
    for toks, src in corpus_sentences(args):
        if src in ('dolly-short', 'dolly-reply'):
            continue
        if is_heldout(toks, args.heldout_pct):
            continue
        train_sentences.append(toks)
    train_ppl, train_n, train_used = corpus_self_ppl(train_sentences, model, args.train_ppl_step)

    # logprob columns: the trainer's own interpolated value (informational; JS recomputes
    # the same formula from the counts so the mapping stays data-driven and inspectable).
    unigram_rows = []
    for tok in sorted(uni.keys() | set(SPECIAL)):
        c = uni.get(tok, 0)
        logp = math.log(max(kn_p1(tok, model), 1e-12))
        unigram_rows.append((
            tok, round(logp, 8), c, kn['cc1'].get(tok, 0), kn['ctotal_bg'].get(tok, 0),
            kn['bn1'].get(tok, 0), kn['bn2'].get(tok, 0), kn['bn3'].get(tok, 0),
        ))
    bigram_rows = []
    for (w1, w2) in sorted(bi.keys()):
        c = bi[(w1, w2)]
        logp = math.log(max(kn_p2(w1, w2, model), 1e-12))
        bigram_rows.append((
            w1, w2, round(logp, 8), c, kn['cc2'].get((w1, w2), 0), kn['ctotal_tg'].get((w1, w2), 0),
            kn['tn1'].get((w1, w2), 0), kn['tn2'].get((w1, w2), 0), kn['tn3'].get((w1, w2), 0),
        ))
    trigram_rows = []
    for (w1, w2, w3), c in sorted(tri.items()):
        logp = interpolated_logprob(w1, w2, w3, model)
        trigram_rows.append((w1, w2, w3, round(logp, 8), c))

    short_unigram_rows = []
    for tok in sorted(short_uni.keys() | set(SPECIAL)):
        c = short_uni.get(tok, 0)
        logp = math.log(max(short_cc1.get(tok, 0) / z1_short, 1e-12)) if c else math.log(1e-12)
        short_unigram_rows.append((tok, round(logp, 8), c, short_cc1.get(tok, 0), 0, 0, 0, 0))
    short_bigram_rows = []
    for (w1, w2) in sorted(short_bi.keys()):
        c = short_bi[(w1, w2)]
        ctx = short_ctx_total.get(w1, 0)
        if ctx > 0:
            g = (disc_short[0] * short_n1.get(w1, 0) + disc_short[1] * short_n2.get(w1, 0)
                 + disc_short[2] * short_n3.get(w1, 0))  # count-mass, not divided
            p = (max(c - discount_for(c, disc_short), 0.0)
                 + g * (short_cc1.get(w2, 0) / z1_short)) / ctx
            logp = math.log(max(p, 1e-12))
        else:
            logp = math.log(max(short_cc1.get(w2, 0) / z1_short, 1e-12))
        short_bigram_rows.append((
            w1, w2, round(logp, 8), c, 0, ctx,
            short_n1.get(w1, 0), short_n2.get(w1, 0), short_n3.get(w1, 0),
        ))

    len_rows = len_stats(reply_lengths)

    meta = {
        'model': 'mkn%d-v1' % args.order,
        'order': args.order,
        'vocab_cap': args.vocab,
        'vocab_actual': len(vocab),
        'seed': args.seed,
        'tokenizer': 'tok-v1',
        'short_max_tokens': args.short_max,
        'heldout_pct': args.heldout_pct,
        'heldout_ppl': round(ppl, 6) if ppl == ppl else 'nan',
        'train_ppl': round(train_ppl, 6) if train_ppl == train_ppl else 'nan',
        'train_ppl_tokens': train_n,
        'train_ppl_sentences': train_used,
        'heldout_tokens': ppl_tokens,
        'sentences': n_sent,
        'dolly_short_replies': len(reply_lengths),
        'unigrams': len(uni),
        'bigrams': len(bi),
        'trigrams': len(tri),
        'disc_tg_1': disc_tg[0], 'disc_tg_2': disc_tg[1], 'disc_tg_3': disc_tg[2],
        'disc_bg_1': disc_bg[0], 'disc_bg_2': disc_bg[1], 'disc_bg_3': disc_bg[2],
        'disc_short_1': disc_short[0], 'disc_short_2': disc_short[1],
        'disc_short_3': disc_short[2],
        'mix_w1': args.mix[0], 'mix_w2': args.mix[1], 'mix_w3': args.mix[2],
        'unigram_z': z1,
        'short_unigram_z': z1_short,
        'built_at': time.strftime('%Y-%m-%dT%H:%M:%SZ', time.gmtime()),
        'source_sentences': json.dumps(dict(sorted(seen_sources.items())), sort_keys=True),
    }
    write_lm(args.out, meta, {
        'unigram': unigram_rows, 'bigram': bigram_rows, 'trigram': trigram_rows,
        'short_unigram': short_unigram_rows, 'short_bigram': short_bigram_rows,
        'len_stats': len_rows,
    })

    dur = time.time() - t0
    mb = os.path.getsize(args.out) / (1024.0 * 1024.0)
    print('fluency LM -> %s' % args.out)
    print('  order=%d vocab=%d/%d sentences=%d (sources: %s)'
          % (args.order, len(vocab), args.vocab, n_sent,
             json.dumps(dict(sorted(seen_sources.items())), sort_keys=True)))
    print('  unigrams=%d bigrams=%d trigrams=%d short_replies=%d'
          % (len(uni), len(bi), len(tri), len(reply_lengths)))
    print('  discounts tg=%s bg=%s short=%s' % (disc_tg, disc_bg, disc_short))
    print('  held-out ppl=%.2f over %d predicted tokens (%d%% holdout)'
          % (ppl, ppl_tokens, args.heldout_pct))
    print('  corpus self-ppl=%.2f anchor over %d sentences (%d predicted tokens)'
          % (train_ppl, train_used, train_n))
    print('  size=%.2f MB duration=%.1fs' % (mb, dur))
    return 0


if __name__ == '__main__':
    sys.exit(main())
