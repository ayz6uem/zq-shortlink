const { testDbPath } = require('./setup');

describe('ShortLink Model', () => {
  let ShortLink;
  let db;
  
  beforeEach(async () => {
    jest.resetModules();
    process.env.DB_PATH = testDbPath;
    
    db = require('../src/config/database');
    await db.init();
    
    ShortLink = require('../src/models/ShortLink');
  });
  
  afterEach(() => {
    if (db) {
      db.close();
    }
  });

  describe('create', () => {
    it('should create a short link with auto-generated short code', () => {
      const originalUrl = 'https://example.com';
      const shortLink = ShortLink.create(originalUrl);
      
      expect(shortLink).toBeInstanceOf(ShortLink);
      expect(shortLink.originalUrl).toBe(originalUrl);
      expect(shortLink.shortCode).toBeDefined();
      expect(shortLink.shortCode.length).toBe(6);
      expect(shortLink.status).toBe('ACTIVE');
      expect(shortLink.clickCount).toBe(0);
    });
    
    it('should create a short link with custom short code', () => {
      const originalUrl = 'https://example.com';
      const customCode = 'mycustom';
      const shortLink = ShortLink.create(originalUrl, { shortCode: customCode });
      
      expect(shortLink.shortCode).toBe(customCode);
    });
    
    it('should create a short link with expiration date', () => {
      const originalUrl = 'https://example.com';
      const futureDate = new Date(Date.now() + 86400000).toISOString();
      const shortLink = ShortLink.create(originalUrl, { expiresAt: futureDate });
      
      expect(shortLink.expiresAt).toBeDefined();
      expect(new Date(shortLink.expiresAt).getTime()).toBeGreaterThan(Date.now());
    });
    
    it('should create a short link with user ID', () => {
      const originalUrl = 'https://example.com';
      const userId = 'user123';
      const shortLink = ShortLink.create(originalUrl, { userId });
      
      expect(shortLink.userId).toBe(userId);
    });
    
    it('should throw error for duplicate custom short code', () => {
      const originalUrl = 'https://example.com';
      const customCode = 'duplicate';
      
      ShortLink.create(originalUrl, { shortCode: customCode });
      
      expect(() => {
        ShortLink.create('https://another.com', { shortCode: customCode });
      }).toThrow('Short code already exists');
    });
  });

  describe('findByShortCode', () => {
    it('should find a short link by short code', () => {
      const originalUrl = 'https://example.com';
      const createdLink = ShortLink.create(originalUrl);
      
      const foundLink = ShortLink.findByShortCode(createdLink.shortCode);
      
      expect(foundLink).toBeInstanceOf(ShortLink);
      expect(foundLink.id).toBe(createdLink.id);
      expect(foundLink.originalUrl).toBe(originalUrl);
    });
    
    it('should return null for non-existent short code', () => {
      const foundLink = ShortLink.findByShortCode('nonexistent');
      expect(foundLink).toBeNull();
    });
  });

  describe('findById', () => {
    it('should find a short link by ID', () => {
      const originalUrl = 'https://example.com';
      const createdLink = ShortLink.create(originalUrl);
      
      const foundLink = ShortLink.findById(createdLink.id);
      
      expect(foundLink).toBeInstanceOf(ShortLink);
      expect(foundLink.shortCode).toBe(createdLink.shortCode);
    });
    
    it('should return null for non-existent ID', () => {
      const foundLink = ShortLink.findById(9999);
      expect(foundLink).toBeNull();
    });
  });

  describe('updateByShortCode', () => {
    it('should update original URL', () => {
      const shortLink = ShortLink.create('https://example.com');
      const newUrl = 'https://updated.com';
      
      const updatedLink = ShortLink.updateByShortCode(shortLink.shortCode, { originalUrl: newUrl });
      
      expect(updatedLink.originalUrl).toBe(newUrl);
    });
    
    it('should update status', () => {
      const shortLink = ShortLink.create('https://example.com');
      
      const updatedLink = ShortLink.updateByShortCode(shortLink.shortCode, { status: 'DISABLED' });
      
      expect(updatedLink.status).toBe('DISABLED');
    });
    
    it('should update expiration date', () => {
      const shortLink = ShortLink.create('https://example.com');
      const newExpiry = new Date(Date.now() + 172800000).toISOString();
      
      const updatedLink = ShortLink.updateByShortCode(shortLink.shortCode, { expiresAt: newExpiry });
      
      expect(updatedLink.expiresAt).toBeDefined();
    });
    
    it('should return null for non-existent short code', () => {
      const updatedLink = ShortLink.updateByShortCode('nonexistent', { originalUrl: 'https://test.com' });
      expect(updatedLink).toBeNull();
    });
  });

  describe('deleteByShortCode', () => {
    it('should delete a short link', () => {
      const shortLink = ShortLink.create('https://example.com');
      
      const deleted = ShortLink.deleteByShortCode(shortLink.shortCode);
      const foundLink = ShortLink.findByShortCode(shortLink.shortCode);
      
      expect(deleted).toBe(true);
      expect(foundLink).toBeNull();
    });
    
    it('should return false for non-existent short code', () => {
      const deleted = ShortLink.deleteByShortCode('nonexistent');
      expect(deleted).toBe(false);
    });
  });

  describe('incrementClickCount', () => {
    it('should increment click count', () => {
      const shortLink = ShortLink.create('https://example.com');
      expect(shortLink.clickCount).toBe(0);
      
      shortLink.incrementClickCount();
      expect(shortLink.clickCount).toBe(1);
      
      shortLink.incrementClickCount();
      expect(shortLink.clickCount).toBe(2);
    });
    
    it('should persist click count to database', () => {
      const shortLink = ShortLink.create('https://example.com');
      shortLink.incrementClickCount();
      
      const foundLink = ShortLink.findByShortCode(shortLink.shortCode);
      expect(foundLink.clickCount).toBe(1);
    });
  });

  describe('isActive', () => {
    it('should return true for active link without expiration', () => {
      const shortLink = ShortLink.create('https://example.com');
      expect(shortLink.isActive()).toBe(true);
    });
    
    it('should return true for active link with future expiration', () => {
      const futureDate = new Date(Date.now() + 86400000).toISOString();
      const shortLink = ShortLink.create('https://example.com', { expiresAt: futureDate });
      expect(shortLink.isActive()).toBe(true);
    });
    
    it('should return false for disabled link', () => {
      const shortLink = ShortLink.create('https://example.com');
      ShortLink.updateByShortCode(shortLink.shortCode, { status: 'DISABLED' });
      
      const foundLink = ShortLink.findByShortCode(shortLink.shortCode);
      expect(foundLink.isActive()).toBe(false);
    });
    
    it('should return false for expired link and update status', () => {
      const pastDate = new Date(Date.now() - 86400000).toISOString();
      
      const shortLink = ShortLink.create('https://example.com', {
        shortCode: 'expiredtest',
        expiresAt: pastDate
      });
      
      expect(shortLink.status).toBe('ACTIVE');
      
      const isActive = shortLink.isActive();
      
      expect(isActive).toBe(false);
      expect(shortLink.status).toBe('EXPIRED');
      
      const updatedLink = ShortLink.findByShortCode('expiredtest');
      expect(updatedLink.status).toBe('EXPIRED');
    });
  });

  describe('toJSON', () => {
    it('should convert to JSON with camelCase keys', () => {
      const shortLink = ShortLink.create('https://example.com');
      const json = shortLink.toJSON();
      
      expect(json).toHaveProperty('id');
      expect(json).toHaveProperty('originalUrl');
      expect(json).toHaveProperty('shortCode');
      expect(json).toHaveProperty('userId');
      expect(json).toHaveProperty('clickCount');
      expect(json).toHaveProperty('expiresAt');
      expect(json).toHaveProperty('createdAt');
      expect(json).toHaveProperty('status');
    });
  });
});
