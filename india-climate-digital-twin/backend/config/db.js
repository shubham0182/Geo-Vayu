const path = require('path');
const fs = require('fs');

let db;
let isSQLite = false;

async function connect() {
  try {
    const { Pool } = require('pg');
    const pool = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: process.env.DB_PORT || 5432,
      database: process.env.DB_NAME || 'india_climate_twin',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      connectionTimeoutMillis: 3000,
    });
    const client = await pool.connect();
    client.release();
    console.log('Connected to PostgreSQL');
    db = pool;
    isSQLite = false;
    return db;
  } catch (err) {
    console.warn('PostgreSQL unavailable, falling back to SQLite:', err.message);
    return initSQLite();
  }
}

function initSQLite() {
  const Database = require('better-sqlite3');
  const dbPath = path.join(__dirname, '..', 'data', 'climate.db');
  const dir = path.dirname(dbPath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

  const sqliteDb = new Database(dbPath);
  sqliteDb.pragma('journal_mode = WAL');
  sqliteDb.pragma('foreign_keys = ON');

  sqliteDb.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      organization TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS climate_data (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state TEXT NOT NULL,
      district TEXT DEFAULT '',
      date TEXT NOT NULL,
      temperature REAL,
      rainfall REAL,
      humidity REAL,
      aqi INTEGER,
      wind_speed REAL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE INDEX IF NOT EXISTS idx_climate_state ON climate_data(state);
    CREATE INDEX IF NOT EXISTS idx_climate_date ON climate_data(date);
    CREATE INDEX IF NOT EXISTS idx_climate_state_date ON climate_data(state, date);
    CREATE TABLE IF NOT EXISTS simulations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER,
      scenario_name TEXT,
      parameters TEXT,
      results TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
    CREATE TABLE IF NOT EXISTS risk_assessments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      state TEXT,
      district TEXT,
      flood_risk INTEGER,
      drought_risk INTEGER,
      heatwave_risk INTEGER,
      cyclone_risk INTEGER,
      overall_risk INTEGER,
      assessment_date TEXT DEFAULT (date('now'))
    );
    CREATE TABLE IF NOT EXISTS alerts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      alert_type TEXT,
      severity TEXT,
      title TEXT,
      description TEXT,
      state TEXT,
      district TEXT,
      is_active INTEGER DEFAULT 1,
      expires_at TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );
  `);

  const count = sqliteDb.prepare('SELECT COUNT(*) as c FROM climate_data').get();
  if (count.c === 0) {
    const { seedDatabase } = require('./seed');
    seedDatabase(sqliteDb);
  }

  console.log('Connected to SQLite at', dbPath);
  db = sqliteDb;
  isSQLite = true;
  return db;
}

function adaptSQL(text) {
  let sql = text;
  sql = sql.replace(/\$(\d+)/g, '?');
  sql = sql.replace(/::numeric/g, '');
  sql = sql.replace(/::text/g, '');
  sql = sql.replace(/JSONB/g, 'TEXT');
  sql = sql.replace(/CURRENT_DATE/g, "date('now')");
  sql = sql.replace(/CURRENT_TIMESTAMP/g, "datetime('now')");
  return sql;
}

module.exports = {
  connect,
  isUsingSQLite: () => isSQLite,
  getDb: () => db,
  query: async (text, params) => {
    if (isSQLite) {
      try {
        const sql = adaptSQL(text);
        const isInsert = /^\s*INSERT/i.test(sql);
        const isSelect = /^\s*SELECT/i.test(sql);

        if (isInsert && /RETURNING/i.test(sql)) {
          const match = sql.match(/INSERT\s+INTO\s+(\w+)/i);
          const table = match ? match[1] : null;
          const clean = sql.replace(/RETURNING\s+.+/i, '');
          const stmt = db.prepare(clean);
          stmt.run(...(params || []));
          if (table) {
            const last = db.prepare('SELECT last_insert_rowid() as id').get();
            const row = db.prepare(`SELECT * FROM ${table} WHERE id = ?`).get(last.id);
            return { rows: [row || last], rowCount: 1 };
          }
          return { rows: [{ id: 0 }], rowCount: 1 };
        }

        if (isSelect) {
          const stmt = db.prepare(sql);
          const rows = stmt.all(...(params || []));
          return { rows, rowCount: rows.length };
        }

        const stmt = db.prepare(sql);
        const info = stmt.run(...(params || []));
        return { rows: [], rowCount: info.changes };
      } catch (err) {
        console.error('SQLite error:', err.message, '\nSQL:', text);
        return { rows: [], rowCount: 0 };
      }
    }

    try {
      return await db.query(text, params);
    } catch (err) {
      console.error('Postgres error:', err.message);
      return { rows: [], rowCount: 0 };
    }
  },
};
