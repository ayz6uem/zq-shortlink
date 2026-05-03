const express = require('express');
const { body, validationResult } = require('express-validator');
const ShortLink = require('../models/ShortLink');

const router = express.Router();

const errorCodes = {
  INVALID_REQUEST: 'INVALID_REQUEST',
  SHORT_CODE_NOT_FOUND: 'SHORT_CODE_NOT_FOUND',
  SHORT_CODE_EXISTS: 'SHORT_CODE_EXISTS',
  LINK_EXPIRED: 'LINK_EXPIRED',
  LINK_DISABLED: 'LINK_DISABLED',
  INTERNAL_ERROR: 'INTERNAL_ERROR'
};

router.post(
  '/',
  [
    body('originalUrl').isURL().withMessage('Invalid URL'),
    body('shortCode').optional().isString().isLength({ min: 3, max: 20 })
      .matches(/^[0-9a-zA-Z]+$/).withMessage('Short code must be alphanumeric'),
    body('expiresAt').optional().isISO8601().withMessage('Invalid date format'),
    body('userId').optional().isString()
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: errorCodes.INVALID_REQUEST,
          message: 'Validation failed',
          details: errors.array()
        });
      }

      const { originalUrl, shortCode, expiresAt, userId } = req.body;
      
      if (expiresAt && new Date(expiresAt) <= new Date()) {
        return res.status(400).json({
          error: errorCodes.INVALID_REQUEST,
          message: 'Expiration date must be in the future'
        });
      }

      const shortLink = ShortLink.create(originalUrl, { shortCode, expiresAt, userId });

      return res.status(201).json(shortLink.toJSON());
    } catch (error) {
      if (error.message.includes('Short code already exists')) {
        return res.status(409).json({
          error: errorCodes.SHORT_CODE_EXISTS,
          message: 'Short code already exists'
        });
      }

      console.error('Error creating short link:', error);
      return res.status(500).json({
        error: errorCodes.INTERNAL_ERROR,
        message: 'Internal server error'
      });
    }
  }
);

router.get('/:shortCode', async (req, res) => {
  try {
    const { shortCode } = req.params;
    const shortLink = ShortLink.findByShortCode(shortCode);

    if (!shortLink) {
      return res.status(404).json({
        error: errorCodes.SHORT_CODE_NOT_FOUND,
        message: 'Short code not found'
      });
    }

    if (!shortLink.isActive()) {
      const errorType = shortLink.status === 'EXPIRED' ? 
        errorCodes.LINK_EXPIRED : errorCodes.LINK_DISABLED;
      const message = shortLink.status === 'EXPIRED' ? 
        'Link has expired' : 'Link has been disabled';
      
      return res.status(410).json({
        error: errorType,
        message
      });
    }

    shortLink.incrementClickCount();

    return res.redirect(302, shortLink.originalUrl);
  } catch (error) {
    console.error('Error redirecting:', error);
    return res.status(500).json({
      error: errorCodes.INTERNAL_ERROR,
      message: 'Internal server error'
    });
  }
});

router.get('/:shortCode/stats', async (req, res) => {
  try {
    const { shortCode } = req.params;
    const shortLink = ShortLink.findByShortCode(shortCode);

    if (!shortLink) {
      return res.status(404).json({
        error: errorCodes.SHORT_CODE_NOT_FOUND,
        message: 'Short code not found'
      });
    }

    const stats = {
      shortCode: shortLink.shortCode,
      originalUrl: shortLink.originalUrl,
      clickCount: shortLink.clickCount,
      createdAt: shortLink.createdAt,
      expiresAt: shortLink.expiresAt,
      status: shortLink.status
    };

    return res.json(stats);
  } catch (error) {
    console.error('Error getting stats:', error);
    return res.status(500).json({
      error: errorCodes.INTERNAL_ERROR,
      message: 'Internal server error'
    });
  }
});

router.put(
  '/:shortCode',
  [
    body('originalUrl').optional().isURL().withMessage('Invalid URL'),
    body('status').optional().isIn(['ACTIVE', 'EXPIRED', 'DISABLED']).withMessage('Invalid status'),
    body('expiresAt').optional().isISO8601().withMessage('Invalid date format')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({
          error: errorCodes.INVALID_REQUEST,
          message: 'Validation failed',
          details: errors.array()
        });
      }

      const { shortCode } = req.params;
      const { originalUrl, status, expiresAt } = req.body;
      
      if (expiresAt && new Date(expiresAt) <= new Date()) {
        return res.status(400).json({
          error: errorCodes.INVALID_REQUEST,
          message: 'Expiration date must be in the future'
        });
      }

      const updates = {};
      if (originalUrl) updates.originalUrl = originalUrl;
      if (status) updates.status = status;
      if (expiresAt) updates.expiresAt = expiresAt;

      if (Object.keys(updates).length === 0) {
        return res.status(400).json({
          error: errorCodes.INVALID_REQUEST,
          message: 'No valid fields to update'
        });
      }

      const updatedLink = ShortLink.updateByShortCode(shortCode, updates);

      if (!updatedLink) {
        return res.status(404).json({
          error: errorCodes.SHORT_CODE_NOT_FOUND,
          message: 'Short code not found'
        });
      }

      return res.json(updatedLink.toJSON());
    } catch (error) {
      console.error('Error updating short link:', error);
      return res.status(500).json({
        error: errorCodes.INTERNAL_ERROR,
        message: 'Internal server error'
      });
    }
  }
);

router.delete('/:shortCode', async (req, res) => {
  try {
    const { shortCode } = req.params;
    const deleted = ShortLink.deleteByShortCode(shortCode);

    if (!deleted) {
      return res.status(404).json({
        error: errorCodes.SHORT_CODE_NOT_FOUND,
        message: 'Short code not found'
      });
    }

    return res.status(204).send();
  } catch (error) {
    console.error('Error deleting short link:', error);
    return res.status(500).json({
      error: errorCodes.INTERNAL_ERROR,
      message: 'Internal server error'
    });
  }
});

module.exports = router;
