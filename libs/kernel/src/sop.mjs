/**
 * Strict SOP Lang v1.1 parser and serializer (soplang-words-lib/docs/language.md).
 * Supports @id declarations, # token-leading comments (preserving '#' inside atoms/strings),
 * quoted JSON strings, $id / $?var references, ?var variables, and repeated keys.
 */

const ID_RE = /^[A-Za-z_][A-Za-z0-9_-]*(?:\.[A-Za-z0-9_][A-Za-z0-9_-]*)*$/;

/** Tokenize SOP Lang text preserving token boundaries and string literals. */
export function tokenizeSop(text) {
  const tokens = [];
  const s = String(text ?? '');
  let i = 0;
  const n = s.length;

  while (i < n) {
    while (i < n && /\s/.test(s[i])) i++;
    if (i >= n) break;

    if (s[i] === '#') {
      while (i < n && s[i] !== '\n' && s[i] !== '\r') i++;
      continue;
    }

    if (s[i] === '@' || s[i] === '"') {
      if (s[i] === '"') {
        const start = i++;
        while (i < n && s[i] !== '"') {
          if (s[i] === '\\' && i + 1 < n) i += 2;
          else i++;
        }
        if (i >= n) throw new SyntaxError(`Unterminated string at offset ${start}`);
        i++;
        tokens.push(s.slice(start, i));
        continue;
      }
      const start = i;
      while (i < n && !/\s/.test(s[i])) i++;
      tokens.push(s.slice(start, i));
      continue;
    }

    // Entry key=value where value may be a quoted string containing spaces
    const start = i;
    while (i < n && !/\s/.test(s[i]) && s[i] !== '=') i++;
    if (i < n && s[i] === '=') {
      i++;
      if (i < n && s[i] === '"') {
        i++;
        while (i < n && s[i] !== '"') {
          if (s[i] === '\\' && i + 1 < n) i += 2;
          else i++;
        }
        if (i >= n) throw new SyntaxError(`Unterminated string value at offset ${start}`);
        i++;
      } else {
        while (i < n && !/\s/.test(s[i])) i++;
      }
      tokens.push(s.slice(start, i));
    } else {
      tokens.push(s.slice(start, i));
    }
  }
  return tokens;
}

/** Decode a single SOP Lang value token into { kind, v, raw }. */
export function readVal(token) {
  if (typeof token !== 'string' || !token.length) {
    throw new SyntaxError(`Invalid SOP value token: ${String(token)}`);
  }
  if (token.startsWith('"')) {
    return { kind: 'string', v: JSON.parse(token), raw: token };
  }
  if (token.startsWith('$')) {
    return { kind: 'ref', v: token.slice(1), raw: token };
  }
  if (token.startsWith('?')) {
    return { kind: 'var', v: token.slice(1), raw: token };
  }
  return { kind: 'atom', v: token, raw: token };
}

/** Encode a JS value into a valid SOP Lang value token. */
export function writeVal(value, kind = null) {
  if (value && typeof value === 'object' && 'kind' in value && 'v' in value) {
    if (value.kind === 'string') return JSON.stringify(String(value.v));
    if (value.kind === 'ref') return '$' + String(value.v).replace(/^\$/, '');
    if (value.kind === 'var') return '?' + String(value.v).replace(/^\?/, '');
    return String(value.v);
  }
  const s = String(value);
  if (kind === 'ref') return s.startsWith('$') ? s : '$' + s;
  if (kind === 'var') return s.startsWith('?') ? s : '?' + s;
  if (kind === 'string') return JSON.stringify(s);
  if (kind === 'atom') {
    if (!s.length || /[\s"\\]/.test(s) || /^[$?@#]/.test(s)) {
      return JSON.stringify(s);
    }
    return s;
  }
  if (!s.length || /[\s"\\]/.test(s) || /^[$?@#]/.test(s)) {
    return JSON.stringify(s);
  }
  return s;
}

/** Parse SOP Lang v1.1 text into wire objects [{ id, type, attrs }]. */
export function parseSop(text) {
  const tokens = tokenizeSop(text);
  const wires = [];
  let i = 0;

  while (i < tokens.length) {
    const idTok = tokens[i++];
    if (!idTok.startsWith('@')) {
      throw new SyntaxError(`Expected @id declaration, got "${idTok}"`);
    }
    const id = idTok.slice(1);
    if (!ID_RE.test(id)) {
      throw new SyntaxError(`Invalid wire identifier "${id}"`);
    }
    if (i >= tokens.length) {
      throw new SyntaxError(`Missing wire type after "@${id}"`);
    }
    const type = tokens[i++];
    if (!ID_RE.test(type)) {
      throw new SyntaxError(`Invalid wire type "${type}" on "@${id}"`);
    }

    const attrs = {};
    while (i < tokens.length && !tokens[i].startsWith('@')) {
      const entry = tokens[i++];
      const eq = entry.indexOf('=');
      if (eq <= 0) {
        throw new SyntaxError(`Expected key=value entry on "@${id}", got "${entry}"`);
      }
      const key = entry.slice(0, eq);
      const raw = entry.slice(eq + 1);
      if (!ID_RE.test(key)) {
        throw new SyntaxError(`Invalid key "${key}" on "@${id}"`);
      }
      readVal(raw);
      if (!attrs[key]) attrs[key] = [];
      attrs[key].push(raw);
    }
    wires.push({ id, type, attrs });
  }
  return wires;
}

/** Format a single wire or an array of wires into canonical single-line-per-wire SOP Lang text. */
export function formatWire(wire) {
  const parts = [`@${wire.id}`, wire.type];
  for (const [key, vals] of Object.entries(wire.attrs || {})) {
    for (const val of vals) parts.push(`${key}=${val}`);
  }
  return parts.join(' ');
}

export function formatSop(wires) {
  return wires.map(formatWire).join('\n');
}

/** Extract decoded plain string/atom/ref values for an attribute on a wire. */
export function attrValues(wire, key) {
  const rawList = wire?.attrs && Object.hasOwn(wire.attrs, key) ? wire.attrs[key] : undefined;
  if (!rawList?.length) return [];
  return rawList.map((raw) => readVal(raw).v);
}

export function attrFirst(wire, key, fallback = undefined) {
  const vals = attrValues(wire, key);
  return vals.length ? vals[0] : fallback;
}
