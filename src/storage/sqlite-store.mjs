import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';
import { formatSop, parseSop } from '../core/sop.mjs';
import { discoverSopSources, extractWireTokens, sha256File } from './sop-discovery.mjs';

const DEFAULT_SQLITE_PATH = fileURLToPath(
  new URL('../../.cache/sop-store.sqlite', import.meta.url),
);

/**
 * Synced SQLite + FTS5 Cache Store over primary `.sop` files (uses Node 22.5+ `node:sqlite`).
 * Primary data stays 100% in `.sop` files; `.sqlite` lives in gitignored `.cache/` and verifies
 * every `.sop` source file (size, mtime, SHA-256) on open so it never drifts out of sync.
 */
export class SQLiteStore {
  constructor({ dbPath = DEFAULT_SQLITE_PATH, ...options } = {}) {
    this.options = options;
    this.dbPath = dbPath === ':memory:' ? ':memory:' : resolve(dbPath);
    this.name = 'sqlite';
    this.db = null;
    this.opened = false;
    this.revision = 1;
    this.externalRecords = [];
    this.syncStats = {
      filesDiscovered: 0,
      filesSynced: 0,
      filesRemoved: 0,
      filesReused: 0,
      syncMs: 0,
    };
  }

  open() {
    if (this.opened) return this.getStats();
    const t0 = performance.now();
    if (this.dbPath !== ':memory:') {
      mkdirSync(dirname(this.dbPath), { recursive: true });
    }

    this.db = new DatabaseSync(this.dbPath);
    this.db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;
      CREATE TABLE IF NOT EXISTS meta (
        k TEXT PRIMARY KEY,
        v TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS sop_files (
        rel_path TEXT PRIMARY KEY,
        shard_id TEXT NOT NULL,
        role TEXT NOT NULL,
        size INTEGER NOT NULL,
        mtime_ms REAL NOT NULL,
        sha256 TEXT NOT NULL
      );
      CREATE TABLE IF NOT EXISTS wires (
        seq INTEGER PRIMARY KEY AUTOINCREMENT,
        id TEXT NOT NULL,
        type TEXT NOT NULL,
        shard_id TEXT NOT NULL,
        role TEXT NOT NULL,
        rel_path TEXT NOT NULL,
        entity_key TEXT,
        sop_line TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_wires_shard ON wires(shard_id);
      CREATE INDEX IF NOT EXISTS idx_wires_role ON wires(role);
      CREATE INDEX IF NOT EXISTS idx_wires_type ON wires(type);
      CREATE INDEX IF NOT EXISTS idx_wires_rel ON wires(rel_path);
      CREATE INDEX IF NOT EXISTS idx_wires_entity ON wires(entity_key);
      CREATE TABLE IF NOT EXISTS wire_tokens (
        wire_seq INTEGER NOT NULL,
        shard_id TEXT NOT NULL,
        token TEXT NOT NULL
      );
      CREATE INDEX IF NOT EXISTS idx_wt_token ON wire_tokens(token);
      CREATE INDEX IF NOT EXISTS idx_wt_seq ON wire_tokens(wire_seq);
      CREATE VIRTUAL TABLE IF NOT EXISTS wires_fts USING fts5(
        entity_key,
        sop_line,
        wire_seq UNINDEXED,
        shard_id UNINDEXED
      );
    `);

    this._syncFromSopFiles(t0);
    this._prepareStatements();
    this.opened = true;
    return this.getStats();
  }

  _syncFromSopFiles(t0) {
    const sources = discoverSopSources(this.options).filter((s) => s.role !== 'ignore_entity');
    const sourceByRel = new Map(sources.map((s) => [s.relPath, s]));
    const existingRows = this.db.prepare('SELECT rel_path, shard_id, role, size, mtime_ms, sha256 FROM sop_files').all();
    const existingByRel = new Map(existingRows.map((r) => [r.rel_path, r]));

    const toRemove = [];
    for (const row of existingRows) {
      if (!sourceByRel.has(row.rel_path)) toRemove.push(row.rel_path);
    }

    const toUpdate = [];
    let reused = 0;

    for (const src of sources) {
      const prev = existingByRel.get(src.relPath);
      if (prev && prev.size === src.size && Math.abs(prev.mtime_ms - src.mtimeMs) < 0.001) {
        reused += 1;
        continue;
      }
      const hash = sha256File(src.absPath);
      if (prev && prev.sha256 === hash && prev.role === src.role && prev.shard_id === src.shardId) {
        // File content identical despite mtime/touch change: update stat metadata cleanly
        this.db.prepare('UPDATE sop_files SET size = ?, mtime_ms = ? WHERE rel_path = ?')
          .run(src.size, src.mtimeMs, src.relPath);
        reused += 1;
        continue;
      }
      toUpdate.push({ src, hash });
    }

    const revRow = this.db.prepare("SELECT v FROM meta WHERE k = 'world_revision'").get();
    let rev = revRow ? Number(revRow.v) : 1;

    if (toRemove.length || toUpdate.length) {
      const delTokens = this.db.prepare('DELETE FROM wire_tokens WHERE wire_seq IN (SELECT seq FROM wires WHERE rel_path = ?)');
      const delFts = this.db.prepare('DELETE FROM wires_fts WHERE wire_seq IN (SELECT seq FROM wires WHERE rel_path = ?)');
      const delWires = this.db.prepare('DELETE FROM wires WHERE rel_path = ?');
      const delFile = this.db.prepare('DELETE FROM sop_files WHERE rel_path = ?');

      const insFile = this.db.prepare(
        'INSERT OR REPLACE INTO sop_files(rel_path, shard_id, role, size, mtime_ms, sha256) VALUES (?, ?, ?, ?, ?, ?)',
      );
      const insWire = this.db.prepare(
        'INSERT INTO wires(id, type, shard_id, role, rel_path, entity_key, sop_line) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      const insTok = this.db.prepare('INSERT INTO wire_tokens(wire_seq, shard_id, token) VALUES (?, ?, ?)');
      const insFts = this.db.prepare('INSERT INTO wires_fts(entity_key, sop_line, wire_seq, shard_id) VALUES (?, ?, ?, ?)');

      this.db.exec('BEGIN IMMEDIATE');
      try {
        for (const rel of toRemove) {
          delTokens.run(rel);
          delFts.run(rel);
          delWires.run(rel);
          delFile.run(rel);
        }

        for (const { src, hash } of toUpdate) {
          delTokens.run(src.relPath);
          delFts.run(src.relPath);
          delWires.run(src.relPath);

          const text = readFileSync(src.absPath, 'utf8');
          const parsed = parseSop(text);
          insFile.run(src.relPath, src.shardId, src.role, src.size, src.mtimeMs, hash);

          for (const w of parsed) {
            if (w.type === 'k.words.sense') {
              const pos = w.attrs?.pos?.[0];
              const n = w.attrs?.n?.[0];
              if (pos !== 'noun' || n !== '1') continue;
            }
            const sopLine = formatSop([w]);
            const { entityKey, tokens } = extractWireTokens(w);
            const info = insWire.run(w.id, w.type, src.shardId, src.role, src.relPath, entityKey || '', sopLine);
            const seq = Number(info.lastInsertRowid);
            if (src.role === 'fact') {
              for (const tok of tokens) insTok.run(seq, src.shardId, tok);
              insFts.run(entityKey || '', sopLine, seq, src.shardId);
            }
          }
        }

        rev += 1;
        this.db.prepare("INSERT OR REPLACE INTO meta(k, v) VALUES ('world_revision', ?)").run(String(rev));
        this.db.exec('COMMIT');
      } catch (err) {
        this.db.exec('ROLLBACK');
        throw err;
      }
    } else if (!revRow) {
      this.db.prepare("INSERT OR REPLACE INTO meta(k, v) VALUES ('world_revision', ?)").run(String(rev));
    }

    this.revision = rev;
    this.syncStats = {
      filesDiscovered: sources.length,
      filesSynced: toUpdate.length,
      filesRemoved: toRemove.length,
      filesReused: reused,
      syncMs: performance.now() - t0,
    };
  }

  _prepareStatements() {
    this.stmtByRole = this.db.prepare('SELECT seq, shard_id, role, rel_path, sop_line FROM wires WHERE role = ?');
    this.stmtByShard = this.db.prepare('SELECT seq, shard_id, role, rel_path, sop_line FROM wires WHERE shard_id = ?');
    this.stmtByType = this.db.prepare('SELECT seq, shard_id, role, rel_path, sop_line FROM wires WHERE type = ?');
    this.stmtShardsByToken = this.db.prepare('SELECT DISTINCT shard_id FROM wire_tokens WHERE token = ?');
    this.stmtSearchToken = this.db.prepare(
      'SELECT DISTINCT w.seq, w.shard_id, w.role, w.rel_path, w.sop_line FROM wire_tokens wt JOIN wires w ON w.seq = wt.wire_seq WHERE wt.token = ? LIMIT ?',
    );
    this.stmtCountToken = this.db.prepare('SELECT COUNT(DISTINCT wire_seq) AS cnt FROM wire_tokens WHERE token = ?');
    this.stmtTokensWithPrefix = this.db.prepare(
      'SELECT DISTINCT token FROM wire_tokens WHERE token >= ? AND token < ? ORDER BY token LIMIT ?',
    );
    this.stmtCountWires = this.db.prepare('SELECT COUNT(*) AS cnt FROM wires');
    this.stmtCountShards = this.db.prepare('SELECT COUNT(DISTINCT shard_id) AS cnt FROM wires');
    this.stmtFtsSearch = this.db.prepare(
      'SELECT w.seq, w.shard_id, w.role, w.rel_path, w.sop_line FROM wires_fts f JOIN wires w ON w.seq = f.wire_seq WHERE wires_fts MATCH ? LIMIT ?',
    );
  }

  _hydrateRows(rows) {
    return rows.map((r) => ({
      seq: r.seq,
      wire: parseSop(r.sop_line)[0],
      shardId: r.shard_id,
      role: r.role,
      relPath: r.rel_path,
    }));
  }

  appendExternalSop(sopText, label = 'external') {
    const parsed = parseSop(sopText);
    for (const w of parsed) {
      const { tokens } = extractWireTokens(w);
      this.externalRecords.push({
        seq: -(this.externalRecords.length + 1),
        wire: w,
        shardId: label,
        role: 'fact',
        relPath: label,
        tokens,
      });
    }
    this.revision += 1;
    return parsed.length;
  }

  getByRole(role) {
    const dbRows = this._hydrateRows(this.stmtByRole.all(role));
    if (role === 'fact' && this.externalRecords.length) {
      return [...dbRows, ...this.externalRecords];
    }
    return dbRows;
  }

  getByShard(shardId) {
    const ext = this.externalRecords.filter((r) => r.shardId === shardId);
    const dbRows = this._hydrateRows(this.stmtByShard.all(shardId));
    return ext.length ? [...dbRows, ...ext] : dbRows;
  }

  getByType(type) {
    const ext = this.externalRecords.filter((r) => r.wire.type === type);
    const dbRows = this._hydrateRows(this.stmtByType.all(type));
    return ext.length ? [...dbRows, ...ext] : dbRows;
  }

  getShardsForToken(token) {
    const clean = String(token ?? '').trim().toLowerCase();
    if (!clean) return [];
    const shards = this.stmtShardsByToken.all(clean).map((r) => r.shard_id);
    for (const ext of this.externalRecords) {
      if (ext.tokens.includes(clean) && !shards.includes(ext.shardId)) shards.push(ext.shardId);
    }
    return shards;
  }

  searchByToken(token, limit = 60) {
    const clean = String(token ?? '').trim().toLowerCase();
    if (!clean) return [];
    const rows = this._hydrateRows(this.stmtSearchToken.all(clean, limit));
    for (const ext of this.externalRecords) {
      if (ext.tokens.includes(clean)) rows.push(ext);
    }
    return rows.slice(0, limit);
  }

  searchFts(queryText, limit = 25) {
    const words = String(queryText ?? '')
      .toLowerCase()
      .split(/\s+/)
      .map((w) => w.replace(/[^a-z0-9_]/g, ''))
      .filter((w) => w.length >= 2);
    if (!words.length) return [];
    const ftsQuery = words.map((w) => `"${w}"`).join(' OR ');
    try {
      return this._hydrateRows(this.stmtFtsSearch.all(ftsQuery, limit));
    } catch {
      return [];
    }
  }

  countByToken(token) {
    const clean = String(token ?? '').trim().toLowerCase();
    if (!clean) return 0;
    const row = this.stmtCountToken.get(clean);
    let cnt = row ? Number(row.cnt) : 0;
    for (const ext of this.externalRecords) {
      if (ext.tokens.includes(clean)) cnt += 1;
    }
    return cnt;
  }

  tokensWithPrefix(prefix, limit = 64) {
    const clean = String(prefix ?? '').trim().toLowerCase();
    if (!clean) return [];
    const upper = clean.slice(0, -1) + String.fromCharCode(clean.charCodeAt(clean.length - 1) + 1);
    const rows = this.stmtTokensWithPrefix.all(clean, upper, limit);
    const out = rows.map((r) => r.token);
    for (const ext of this.externalRecords) {
      for (const token of ext.tokens) {
        if (out.length >= limit) return out;
        if (token.startsWith(clean) && !out.includes(token)) out.push(token);
      }
    }
    return out;
  }

  getStats() {
    const wireCount = this.db ? Number(this.stmtCountWires.get().cnt) + this.externalRecords.length : 0;
    const shardCount = this.db ? Number(this.stmtCountShards.get().cnt) : 0;
    return {
      backend: 'sqlite',
      dbPath: this.dbPath,
      revision: this.revision,
      wireCount,
      shardCount,
      ...this.syncStats,
    };
  }

  close() {
    if (this.db) {
      this.db.close();
      this.db = null;
      this.opened = false;
    }
  }
}
