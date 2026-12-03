import { DatabaseSync } from 'node:sqlite';
import { isDeepStrictEqual } from 'node:util';
import { formatSop, parseSop, readVal } from '../../kernel/src/sop.mjs';

export class ConversationTurnConflict extends Error {
  constructor(sessionId, requestedTurn, nextTurn) {
    super(`Session ${sessionId} expects turn ${nextTurn}, received ${requestedTurn}`);
    this.name = 'ConversationTurnConflict';
    this.sessionId = sessionId;
    this.requestedTurn = requestedTurn;
    this.nextTurn = nextTurn;
  }
}

const noUpperBound = Number.MAX_SAFE_INTEGER + 1;

function nonempty(value, label) {
  if (typeof value !== 'string' || !value.trim() || value.includes('\0')) {
    throw new TypeError('Expected a nonempty ' + label);
  }
}

function checkTurn(value) {
  if (!Number.isSafeInteger(value) || value < 1) throw new RangeError('Expected a positive safe turn number');
}

function encodeFrame(wires) {
  if (!Array.isArray(wires)) throw new TypeError('Expected a conversation frame array');
  const input = wires.map(wire => {
    if (typeof wire?.id !== 'string' || typeof wire.type !== 'string' || !wire.attrs
        || typeof wire.attrs !== 'object' || Array.isArray(wire.attrs)
        || Object.values(wire.attrs).some(values => !Array.isArray(values) || !values.length
          || values.some(value => typeof value !== 'string' || !value.length))) {
      throw new TypeError('Expected a frame wire with valid attributes');
    }
    return { id: wire.id, type: wire.type, attrs: wire.attrs };
  });
  const sop = formatSop(input);
  const decoded = parseSop(sop);
  if (!isDeepStrictEqual(decoded, input)) throw new Error('Conversation frame is not losslessly serializable');
  const ids = new Set(decoded.map(wire => wire.id));
  if (ids.size !== decoded.length) throw new Error('Duplicate address in conversation frame');
  for (const { id, attrs } of decoded) {
    for (const tokens of Object.values(attrs)) {
      for (const token of tokens) {
        const value = readVal(token);
        if (value.kind === 'var') throw new Error('Unbound variable in conversation frame ' + id);
        if (value.kind === 'ref' && !ids.has(value.v)) throw new Error(`Uncarried reference ${value.v} in ${id}`);
      }
    }
  }
  return { sop, types: new Set(decoded.map(wire => wire.type)) };
}

function latestBefore(frames, beforeTurn) {
  let left = 0;
  let right = frames.length;
  while (left < right) {
    const middle = left + Math.floor((right - left) / 2);
    if (frames[middle].turn < beforeTurn) left = middle + 1;
    else right = middle;
  }
  return frames[left - 1];
}

function memoryBackend() {
  const sessions = new Map();
  return {
    nextTurn(sessionId) { return (sessions.get(sessionId)?.frames.at(-1)?.turn ?? 0) + 1; },
    latest(sessionId, beforeTurn, type) {
      const history = sessions.get(sessionId);
      const frames = type === undefined ? history?.frames : history?.byType.get(type);
      return frames && latestBefore(frames, beforeTurn);
    },
    append(sessionId, turn, { sop, types }) {
      const history = sessions.get(sessionId) ?? { frames: [], byType: new Map() };
      const nextTurn = (history.frames.at(-1)?.turn ?? 0) + 1;
      if (turn !== nextTurn) throw new ConversationTurnConflict(sessionId, turn, nextTurn);
      const row = { turn, sop };
      history.frames.push(row);
      for (const type of types) {
        if (!history.byType.has(type)) history.byType.set(type, []);
        history.byType.get(type).push(row);
      }
      sessions.set(sessionId, history);
    },
    close() { sessions.clear(); },
  };
}

function transaction(db, work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const value = work();
    db.exec('COMMIT');
    return value;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

function sqliteBackend(path) {
  nonempty(path, 'conversation history path');
  const db = new DatabaseSync(path);
  try {
    db.exec('PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
    transaction(db, () => db.exec(`
      CREATE TABLE IF NOT EXISTS conversation_history_frames (
        session_id TEXT NOT NULL,
        turn INTEGER NOT NULL CHECK (turn >= 1),
        sop TEXT NOT NULL,
        PRIMARY KEY (session_id, turn)
      ) STRICT, WITHOUT ROWID;
      CREATE TABLE IF NOT EXISTS conversation_history_frame_types (
        session_id TEXT NOT NULL,
        wire_type TEXT NOT NULL,
        turn INTEGER NOT NULL,
        PRIMARY KEY (session_id, wire_type, turn),
        FOREIGN KEY (session_id, turn) REFERENCES conversation_history_frames (session_id, turn)
      ) STRICT, WITHOUT ROWID;
    `));
    const latest = db.prepare(`
      SELECT turn, sop FROM conversation_history_frames
      WHERE session_id = ? AND turn < ? ORDER BY turn DESC LIMIT 1
    `);
    const latestType = db.prepare(`
      SELECT frame.turn, frame.sop
      FROM conversation_history_frame_types AS indexed
      JOIN conversation_history_frames AS frame USING (session_id, turn)
      WHERE indexed.session_id = ? AND indexed.wire_type = ? AND indexed.turn < ?
      ORDER BY indexed.turn DESC LIMIT 1
    `);
    const head = db.prepare(`
      SELECT turn FROM conversation_history_frames
      WHERE session_id = ? ORDER BY turn DESC LIMIT 1
    `);
    const insertFrame = db.prepare('INSERT INTO conversation_history_frames VALUES (?, ?, ?)');
    const insertType = db.prepare('INSERT INTO conversation_history_frame_types VALUES (?, ?, ?)');
    return {
      nextTurn(sessionId) { return (head.get(sessionId)?.turn ?? 0) + 1; },
      latest(sessionId, beforeTurn, type) {
        return type === undefined ? latest.get(sessionId, beforeTurn) : latestType.get(sessionId, type, beforeTurn);
      },
      append(sessionId, turn, { sop, types }) {
        transaction(db, () => {
          const nextTurn = (head.get(sessionId)?.turn ?? 0) + 1;
          if (turn !== nextTurn) throw new ConversationTurnConflict(sessionId, turn, nextTurn);
          insertFrame.run(sessionId, turn, sop);
          for (const type of types) insertType.run(sessionId, type, turn);
        });
      },
      close() { db.close(); },
    };
  } catch (error) {
    db.close();
    throw error;
  }
}

/** Persistent, append-only snapshots of already validated session export circuits. */
export function openConversationHistory({ storage = 'memory', path } = {}) {
  if (storage !== 'memory' && storage !== 'sqlite') throw new Error('Unknown conversation history storage ' + storage);
  const backend = storage === 'memory' ? memoryBackend() : sqliteBackend(path);
  let closed = false;

  function checkSession(sessionId) {
    if (closed) throw new Error('Conversation history is closed');
    nonempty(sessionId, 'conversation session ID');
  }

  function latest(sessionId, beforeTurn, type) {
    checkSession(sessionId);
    if (beforeTurn !== undefined) checkTurn(beforeTurn);
    const row = backend.latest(sessionId, beforeTurn ?? noUpperBound, type);
    return row ? { turn: row.turn, wires: parseSop(row.sop) } : null;
  }

  return {
    nextTurn(sessionId) {
      checkSession(sessionId);
      return backend.nextTurn(sessionId);
    },
    latest(sessionId, { beforeTurn } = {}) { return latest(sessionId, beforeTurn); },
    latestOfType(sessionId, type, { beforeTurn } = {}) {
      nonempty(type, 'wire type');
      return latest(sessionId, beforeTurn, type);
    },
    append(sessionId, expectedTurn, wires) {
      checkSession(sessionId);
      checkTurn(expectedTurn);
      const frame = encodeFrame(wires);
      backend.append(sessionId, expectedTurn, frame);
      return { turn: expectedTurn, wires: parseSop(frame.sop) };
    },
    close() {
      if (closed) return;
      backend.close();
      closed = true;
    },
  };
}
