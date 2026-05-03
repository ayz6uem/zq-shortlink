const { testDbPath } = require('./setup');

describe('ShortCodeGenerator', () => {
  let shortCodeGenerator;
  let db;
  
  beforeEach(async () => {
    jest.resetModules();
    process.env.DB_PATH = testDbPath;
    
    db = require('../src/config/database');
    await db.init();
    
    shortCodeGenerator = require('../src/utils/shortCodeGenerator');
  });
  
  afterEach(() => {
    if (db) {
      db.close();
    }
  });

  describe('base62Encode', () => {
    it('should encode 0 correctly', () => {
      expect(shortCodeGenerator.base62Encode(0)).toBe('0');
    });
    
    it('should encode positive numbers correctly', () => {
      expect(shortCodeGenerator.base62Encode(1)).toBe('1');
      expect(shortCodeGenerator.base62Encode(10)).toBe('a');
      expect(shortCodeGenerator.base62Encode(36)).toBe('A');
      expect(shortCodeGenerator.base62Encode(62)).toBe('10');
      expect(shortCodeGenerator.base62Encode(124)).toBe('20');
    });
    
    it('should generate unique codes for different numbers', () => {
      const codes = new Set();
      for (let i = 0; i < 1000; i++) {
        const code = shortCodeGenerator.base62Encode(i);
        codes.add(code);
      }
      expect(codes.size).toBe(1000);
    });
  });

  describe('generateRandomShortCode', () => {
    it('should generate codes of default length', () => {
      const code = shortCodeGenerator.generateRandomShortCode();
      expect(code.length).toBe(shortCodeGenerator.SHORT_CODE_LENGTH);
    });
    
    it('should generate codes of specified length', () => {
      const lengths = [4, 6, 8, 10];
      lengths.forEach(length => {
        const code = shortCodeGenerator.generateRandomShortCode(length);
        expect(code.length).toBe(length);
      });
    });
    
    it('should generate codes with only alphanumeric characters', () => {
      const validPattern = /^[0-9a-zA-Z]+$/;
      for (let i = 0; i < 100; i++) {
        const code = shortCodeGenerator.generateRandomShortCode();
        expect(validPattern.test(code)).toBe(true);
      }
    });
    
    it('should generate mostly unique codes', () => {
      const codes = new Set();
      const iterations = 1000;
      for (let i = 0; i < iterations; i++) {
        const code = shortCodeGenerator.generateRandomShortCode();
        codes.add(code);
      }
      expect(codes.size).toBeGreaterThan(iterations * 0.99);
    });
  });

  describe('isShortCodeExists', () => {
    it('should return false for non-existent codes', () => {
      expect(shortCodeGenerator.isShortCodeExists('nonexistent')).toBe(false);
    });
    
    it('should return true for existing codes', () => {
      const ShortLink = require('../src/models/ShortLink');
      const originalUrl = 'https://example.com';
      const customCode = 'testcode';
      
      ShortLink.create(originalUrl, { shortCode: customCode });
      
      expect(shortCodeGenerator.isShortCodeExists('testcode')).toBe(true);
    });
  });

  describe('generateUniqueShortCode', () => {
    it('should generate a unique short code', () => {
      const code = shortCodeGenerator.generateUniqueShortCode();
      expect(code.length).toBe(shortCodeGenerator.SHORT_CODE_LENGTH);
      expect(shortCodeGenerator.isShortCodeExists(code)).toBe(false);
    });
  });

  describe('validateCustomShortCode', () => {
    it('should validate empty short code', () => {
      const result = shortCodeGenerator.validateCustomShortCode('');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('non-empty');
    });
    
    it('should validate null short code', () => {
      const result = shortCodeGenerator.validateCustomShortCode(null);
      expect(result.valid).toBe(false);
    });
    
    it('should validate short code that is too short', () => {
      const result = shortCodeGenerator.validateCustomShortCode('ab');
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('length');
    });
    
    it('should validate short code that is too long', () => {
      const longCode = 'a'.repeat(21);
      const result = shortCodeGenerator.validateCustomShortCode(longCode);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('length');
    });
    
    it('should validate short code with invalid characters', () => {
      const invalidCodes = ['abc!', 'ab cd', 'ab@cd', 'ab#cd'];
      invalidCodes.forEach(code => {
        const result = shortCodeGenerator.validateCustomShortCode(code);
        expect(result.valid).toBe(false);
        expect(result.reason).toContain('alphanumeric');
      });
    });
    
    it('should validate existing short code', () => {
      const ShortLink = require('../src/models/ShortLink');
      const existingCode = 'existing123';
      
      ShortLink.create('https://example.com', { shortCode: existingCode });
      
      const result = shortCodeGenerator.validateCustomShortCode(existingCode);
      expect(result.valid).toBe(false);
      expect(result.reason).toContain('already exists');
    });
    
    it('should validate valid custom short code', () => {
      const validCodes = ['mycode', 'Test123', 'abc123XYZ'];
      validCodes.forEach(code => {
        const result = shortCodeGenerator.validateCustomShortCode(code);
        expect(result.valid).toBe(true);
      });
    });
  });
});
