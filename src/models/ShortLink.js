const db = require('../config/database');
const { generateUniqueShortCode, validateCustomShortCode } = require('../utils/shortCodeGenerator');

class ShortLink {
  constructor(data) {
    this.id = data.id;
    this.originalUrl = data.original_url;
    this.shortCode = data.short_code;
    this.userId = data.user_id;
    this.clickCount = data.click_count;
    this.expiresAt = data.expires_at;
    this.createdAt = data.created_at;
    this.status = data.status;
  }

  static create(originalUrl, options = {}) {
    const { shortCode: customShortCode, userId, expiresAt } = options;
    let shortCode;
    
    if (customShortCode) {
      const validation = validateCustomShortCode(customShortCode);
      if (!validation.valid) {
        throw new Error(validation.reason);
      }
      shortCode = customShortCode;
    } else {
      shortCode = generateUniqueShortCode();
    }
    
    const now = new Date().toISOString();
    const expiresAtValue = expiresAt ? new Date(expiresAt).toISOString() : null;
    
    try {
      const stmt = db.prepare(`
        INSERT INTO short_links (original_url, short_code, user_id, expires_at, created_at, status)
        VALUES (?, ?, ?, ?, ?, 'ACTIVE')
      `);
      
      const result = stmt.run(originalUrl, shortCode, userId || null, expiresAtValue, now);
      
      return ShortLink.findById(result.lastInsertRowid);
    } catch (error) {
      if (error.code === 'SQLITE_CONSTRAINT') {
        if (customShortCode) {
          throw new Error('Short code already exists');
        } else {
          return ShortLink.create(originalUrl, options);
        }
      }
      throw error;
    }
  }

  static findByShortCode(shortCode) {
    const stmt = db.prepare('SELECT * FROM short_links WHERE short_code = ?');
    const row = stmt.get(shortCode);
    return row ? new ShortLink(row) : null;
  }

  static findById(id) {
    const stmt = db.prepare('SELECT * FROM short_links WHERE id = ?');
    const row = stmt.get(id);
    return row ? new ShortLink(row) : null;
  }

  static updateByShortCode(shortCode, updates) {
    const allowedFields = ['original_url', 'status', 'expires_at'];
    const updateFields = [];
    const values = [];
    
    for (const [key, value] of Object.entries(updates)) {
      const dbKey = key.replace(/[A-Z]/g, letter => `_${letter.toLowerCase()}`);
      if (allowedFields.includes(dbKey)) {
        updateFields.push(`${dbKey} = ?`);
        values.push(value);
      }
    }
    
    if (updateFields.length === 0) {
      return null;
    }
    
    values.push(shortCode);
    const stmt = db.prepare(`
      UPDATE short_links SET ${updateFields.join(', ')} WHERE short_code = ?
    `);
    
    const result = stmt.run(...values);
    if (result.changes === 0) {
      return null;
    }
    
    return ShortLink.findByShortCode(shortCode);
  }

  static deleteByShortCode(shortCode) {
    const stmt = db.prepare('DELETE FROM short_links WHERE short_code = ?');
    const result = stmt.run(shortCode);
    return result.changes > 0;
  }

  incrementClickCount() {
    const stmt = db.prepare('UPDATE short_links SET click_count = click_count + 1 WHERE id = ?');
    stmt.run(this.id);
    this.clickCount++;
  }

  isActive() {
    if (this.status !== 'ACTIVE') {
      return false;
    }
    
    if (this.expiresAt) {
      const expiresAt = new Date(this.expiresAt);
      const now = new Date();
      
      if (now > expiresAt) {
        this.status = 'EXPIRED';
        const stmt = db.prepare('UPDATE short_links SET status = ? WHERE id = ?');
        stmt.run('EXPIRED', this.id);
        return false;
      }
    }
    
    return true;
  }

  toJSON() {
    return {
      id: this.id,
      originalUrl: this.originalUrl,
      shortCode: this.shortCode,
      userId: this.userId,
      clickCount: this.clickCount,
      expiresAt: this.expiresAt,
      createdAt: this.createdAt,
      status: this.status
    };
  }
}

module.exports = ShortLink;
