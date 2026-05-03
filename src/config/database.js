const initSqlJs = require('sql.js');
const path = require('path');
const fs = require('fs');

const dbPath = process.env.DB_PATH || path.join(__dirname, '../../data/shortlinks.db');

let db = null;
let isInitialized = false;
let lastInsertRowId = 0;

async function initDatabase() {
  if (isInitialized) {
    return db;
  }

  const SQL = await initSqlJs();
  
  const dbDir = path.dirname(dbPath);
  if (!fs.existsSync(dbDir)) {
    fs.mkdirSync(dbDir, { recursive: true });
  }

  if (fs.existsSync(dbPath)) {
    const fileBuffer = fs.readFileSync(dbPath);
    db = new SQL.Database(fileBuffer);
  } else {
    db = new SQL.Database();
  }

  db.run(`
    CREATE TABLE IF NOT EXISTS short_links (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      original_url TEXT NOT NULL,
      short_code TEXT NOT NULL UNIQUE,
      user_id TEXT,
      click_count INTEGER DEFAULT 0,
      expires_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      status TEXT DEFAULT 'ACTIVE' CHECK(status IN ('ACTIVE', 'EXPIRED', 'DISABLED'))
    )
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_short_code ON short_links(short_code)
  `);

  db.run(`
    CREATE INDEX IF NOT EXISTS idx_status ON short_links(status)
  `);

  saveDatabase();

  isInitialized = true;
  return db;
}

function saveDatabase() {
  if (db) {
    const data = db.export();
    const buffer = Buffer.from(data);
    fs.writeFileSync(dbPath, buffer);
  }
}

function getLastInsertRowId() {
  const stmt = db.prepare('SELECT last_insert_rowid() as id');
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row.id;
  }
  stmt.free();
  return lastInsertRowId;
}

function getRowsModified() {
  const stmt = db.prepare('SELECT changes() as changes');
  if (stmt.step()) {
    const row = stmt.getAsObject();
    stmt.free();
    return row.changes;
  }
  stmt.free();
  return 0;
}

function prepare(sql) {
  return {
    run: function(...params) {
      try {
        const flatParams = params.flat();
        const stmt = db.prepare(sql);
        if (flatParams.length > 0) {
          stmt.bind(flatParams);
        }
        stmt.step();
        stmt.free();
        lastInsertRowId = getLastInsertRowId();
        const rowsModified = getRowsModified();
        saveDatabase();
        return {
          lastInsertRowid: lastInsertRowId,
          changes: rowsModified
        };
      } catch (error) {
        if (error.message && (error.message.includes('UNIQUE constraint') || error.message.includes('constraint failed'))) {
          const constraintError = new Error('SQLITE_CONSTRAINT: UNIQUE constraint failed');
          constraintError.code = 'SQLITE_CONSTRAINT';
          throw constraintError;
        }
        throw error;
      }
    },
    get: function(...params) {
      const flatParams = params.flat();
      const stmt = db.prepare(sql);
      if (flatParams.length > 0) {
        stmt.bind(flatParams);
      }
      
      if (stmt.step()) {
        const row = stmt.getAsObject();
        stmt.free();
        return row;
      }
      
      stmt.free();
      return undefined;
    },
    all: function(...params) {
      const flatParams = params.flat();
      const rows = [];
      const stmt = db.prepare(sql);
      if (flatParams.length > 0) {
        stmt.bind(flatParams);
      }
      
      while (stmt.step()) {
        rows.push(stmt.getAsObject());
      }
      
      stmt.free();
      return rows;
    }
  };
}

const dbWrapper = {
  init: initDatabase,
  prepare: prepare,
  exec: function(sql) {
    db.run(sql);
    saveDatabase();
  },
  close: function() {
    if (db) {
      saveDatabase();
      db.close();
      db = null;
      isInitialized = false;
    }
  },
  isInitialized: function() {
    return isInitialized;
  },
  getDb: function() {
    return db;
  }
};

module.exports = dbWrapper;
