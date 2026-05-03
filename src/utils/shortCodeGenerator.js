const crypto = require('crypto');
const db = require('../config/database');

const BASE62_CHARS = '0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ';
const SHORT_CODE_LENGTH = parseInt(process.env.SHORT_CODE_LENGTH) || 6;
const MAX_RETRY_ATTEMPTS = parseInt(process.env.MAX_RETRY_ATTEMPTS) || 5;

function base62Encode(num) {
  let encoded = '';
  const base = BASE62_CHARS.length;
  
  if (num === 0) {
    return BASE62_CHARS[0];
  }
  
  while (num > 0) {
    encoded = BASE62_CHARS[num % base] + encoded;
    num = Math.floor(num / base);
  }
  
  return encoded;
}

function generateRandomShortCode(length = SHORT_CODE_LENGTH) {
  const base = BASE62_CHARS.length;
  let result = '';
  
  const randomBytes = crypto.randomBytes(length);
  for (let i = 0; i < length; i++) {
    const randomIndex = randomBytes[i] % base;
    result += BASE62_CHARS[randomIndex];
  }
  
  return result;
}

function isShortCodeExists(shortCode) {
  const stmt = db.prepare('SELECT COUNT(*) as count FROM short_links WHERE short_code = ?');
  const result = stmt.get(shortCode);
  return result.count > 0;
}

function generateUniqueShortCode() {
  for (let i = 0; i < MAX_RETRY_ATTEMPTS; i++) {
    const shortCode = generateRandomShortCode();
    
    if (!isShortCodeExists(shortCode)) {
      return shortCode;
    }
  }
  
  throw new Error('Failed to generate unique short code after multiple attempts');
}

function validateCustomShortCode(shortCode) {
  if (!shortCode || typeof shortCode !== 'string') {
    return { valid: false, reason: 'Short code must be a non-empty string' };
  }
  
  if (shortCode.length < 3 || shortCode.length > 20) {
    return { valid: false, reason: 'Short code length must be between 3 and 20 characters' };
  }
  
  const validPattern = /^[0-9a-zA-Z]+$/;
  if (!validPattern.test(shortCode)) {
    return { valid: false, reason: 'Short code can only contain alphanumeric characters' };
  }
  
  if (isShortCodeExists(shortCode)) {
    return { valid: false, reason: 'Short code already exists' };
  }
  
  return { valid: true };
}

module.exports = {
  base62Encode,
  generateRandomShortCode,
  isShortCodeExists,
  generateUniqueShortCode,
  validateCustomShortCode,
  SHORT_CODE_LENGTH,
  MAX_RETRY_ATTEMPTS
};
