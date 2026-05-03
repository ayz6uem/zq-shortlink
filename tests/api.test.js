const request = require('supertest');
const { testDbPath } = require('./setup');

describe('API Integration Tests', () => {
  let app;
  
  beforeEach(async () => {
    jest.resetModules();
    process.env.DB_PATH = testDbPath;
    process.env.PORT = '3001';
    
    const db = require('../src/config/database');
    await db.init();
    
    app = require('../src/index');
  });
  
  afterEach(() => {
    const db = require('../src/config/database');
    db.close();
  });

  describe('POST /api/links - Create Short Link', () => {
    it('should create a short link with auto-generated code', async () => {
      const response = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect('Content-Type', /json/)
        .expect(201);
      
      expect(response.body).toHaveProperty('id');
      expect(response.body.originalUrl).toBe('https://example.com');
      expect(response.body.shortCode).toBeDefined();
      expect(response.body.shortCode.length).toBe(6);
      expect(response.body.status).toBe('ACTIVE');
    });
    
    it('should create a short link with custom code', async () => {
      const customCode = 'mycustom123';
      const response = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com',
          shortCode: customCode
        })
        .expect('Content-Type', /json/)
        .expect(201);
      
      expect(response.body.shortCode).toBe(customCode);
    });
    
    it('should create a short link with expiration date', async () => {
      const futureDate = new Date(Date.now() + 86400000).toISOString();
      const response = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com',
          expiresAt: futureDate
        })
        .expect('Content-Type', /json/)
        .expect(201);
      
      expect(response.body.expiresAt).toBeDefined();
    });
    
    it('should reject invalid URL', async () => {
      const response = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'not-a-valid-url'
        })
        .expect('Content-Type', /json/)
        .expect(400);
      
      expect(response.body.error).toBe('INVALID_REQUEST');
    });
    
    it('should reject past expiration date', async () => {
      const pastDate = new Date(Date.now() - 86400000).toISOString();
      const response = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com',
          expiresAt: pastDate
        })
        .expect('Content-Type', /json/)
        .expect(400);
      
      expect(response.body.error).toBe('INVALID_REQUEST');
    });
    
    it('should reject duplicate custom short code', async () => {
      const customCode = 'duplicate123';
      
      await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com',
          shortCode: customCode
        })
        .expect(201);
      
      const response = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://another.com',
          shortCode: customCode
        })
        .expect('Content-Type', /json/)
        .expect(409);
      
      expect(response.body.error).toBe('SHORT_CODE_EXISTS');
    });
    
    it('should reject short code with invalid characters', async () => {
      const response = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com',
          shortCode: 'invalid@code'
        })
        .expect('Content-Type', /json/)
        .expect(400);
      
      expect(response.body.error).toBe('INVALID_REQUEST');
    });
  });

  describe('GET /api/links/:shortCode - Redirect', () => {
    it('should redirect to original URL with 302 status', async () => {
      const createResponse = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect(201);
      
      const shortCode = createResponse.body.shortCode;
      
      await request(app)
        .get(`/api/links/${shortCode}`)
        .expect('Location', 'https://example.com')
        .expect(302);
    });
    
    it('should increment click count on redirect', async () => {
      const createResponse = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect(201);
      
      const shortCode = createResponse.body.shortCode;
      
      const statsResponse1 = await request(app)
        .get(`/api/links/${shortCode}/stats`)
        .expect(200);
      
      expect(statsResponse1.body.clickCount).toBe(0);
      
      await request(app)
        .get(`/api/links/${shortCode}`)
        .expect(302);
      
      const statsResponse2 = await request(app)
        .get(`/api/links/${shortCode}/stats`)
        .expect(200);
      
      expect(statsResponse2.body.clickCount).toBe(1);
    });
    
    it('should return 404 for non-existent short code', async () => {
      const response = await request(app)
        .get('/api/links/nonexistent')
        .expect('Content-Type', /json/)
        .expect(404);
      
      expect(response.body.error).toBe('SHORT_CODE_NOT_FOUND');
    });
  });

  describe('GET /api/links/:shortCode/stats - Get Statistics', () => {
    it('should return statistics for existing short code', async () => {
      const createResponse = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect(201);
      
      const shortCode = createResponse.body.shortCode;
      
      const statsResponse = await request(app)
        .get(`/api/links/${shortCode}/stats`)
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(statsResponse.body).toHaveProperty('shortCode');
      expect(statsResponse.body).toHaveProperty('originalUrl');
      expect(statsResponse.body).toHaveProperty('clickCount');
      expect(statsResponse.body).toHaveProperty('createdAt');
      expect(statsResponse.body).toHaveProperty('status');
    });
    
    it('should return 404 for non-existent short code', async () => {
      const response = await request(app)
        .get('/api/links/nonexistent/stats')
        .expect('Content-Type', /json/)
        .expect(404);
      
      expect(response.body.error).toBe('SHORT_CODE_NOT_FOUND');
    });
  });

  describe('PUT /api/links/:shortCode - Update Short Link', () => {
    it('should update original URL', async () => {
      const createResponse = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect(201);
      
      const shortCode = createResponse.body.shortCode;
      const newUrl = 'https://updated.com';
      
      const updateResponse = await request(app)
        .put(`/api/links/${shortCode}`)
        .send({
          originalUrl: newUrl
        })
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(updateResponse.body.originalUrl).toBe(newUrl);
    });
    
    it('should update status', async () => {
      const createResponse = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect(201);
      
      const shortCode = createResponse.body.shortCode;
      
      const updateResponse = await request(app)
        .put(`/api/links/${shortCode}`)
        .send({
          status: 'DISABLED'
        })
        .expect('Content-Type', /json/)
        .expect(200);
      
      expect(updateResponse.body.status).toBe('DISABLED');
    });
    
    it('should reject invalid status', async () => {
      const createResponse = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect(201);
      
      const shortCode = createResponse.body.shortCode;
      
      const response = await request(app)
        .put(`/api/links/${shortCode}`)
        .send({
          status: 'INVALID_STATUS'
        })
        .expect('Content-Type', /json/)
        .expect(400);
      
      expect(response.body.error).toBe('INVALID_REQUEST');
    });
    
    it('should return 404 for non-existent short code', async () => {
      const response = await request(app)
        .put('/api/links/nonexistent')
        .send({
          originalUrl: 'https://updated.com'
        })
        .expect('Content-Type', /json/)
        .expect(404);
      
      expect(response.body.error).toBe('SHORT_CODE_NOT_FOUND');
    });
  });

  describe('DELETE /api/:shortCode - Delete Short Link', () => {
    it('should delete existing short link', async () => {
      const createResponse = await request(app)
        .post('/api/links')
        .send({
          originalUrl: 'https://example.com'
        })
        .expect(201);
      
      const shortCode = createResponse.body.shortCode;
      
      await request(app)
        .delete(`/api/${shortCode}`)
        .expect(204);
      
      await request(app)
        .get(`/api/links/${shortCode}`)
        .expect(404);
    });
    
    it('should return 404 for non-existent short code', async () => {
      const response = await request(app)
        .delete('/api/nonexistent')
        .expect('Content-Type', /json/)
        .expect(404);
      
      expect(response.body.error).toBe('SHORT_CODE_NOT_FOUND');
    });
  });

  describe('Concurrent Creation Tests', () => {
    it('should handle concurrent creations without collisions', async () => {
      const promises = [];
      const iterations = 10;
      
      for (let i = 0; i < iterations; i++) {
        promises.push(
          request(app)
            .post('/api/links')
            .send({
              originalUrl: `https://example.com/${i}`
            })
        );
      }
      
      const responses = await Promise.all(promises);
      
      const shortCodes = new Set();
      responses.forEach((response, index) => {
        expect(response.status).toBe(201);
        expect(response.body.shortCode).toBeDefined();
        shortCodes.add(response.body.shortCode);
      });
      
      expect(shortCodes.size).toBe(iterations);
    });
    
    it('should reject concurrent custom short code attempts', async () => {
      const customCode = 'concurrent123';
      
      const promises = [];
      for (let i = 0; i < 5; i++) {
        promises.push(
          request(app)
            .post('/api/links')
            .send({
              originalUrl: `https://example.com/${i}`,
              shortCode: customCode
            })
        );
      }
      
      const responses = await Promise.all(promises);
      
      const successCount = responses.filter(r => r.status === 201).length;
      const conflictCount = responses.filter(r => r.status === 409).length;
      
      expect(successCount).toBe(1);
      expect(conflictCount).toBe(4);
    });
  });
});
