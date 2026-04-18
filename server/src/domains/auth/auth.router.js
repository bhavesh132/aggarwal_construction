'use strict';

const express = require('express');
const { auth_limiter } = require('../../middleware/rateLimiter');
const validate = require('../../middleware/validate');
const authenticate = require('../../middleware/auth');
const schema = require('./auth.schema');
const service = require('./auth.service');

const router = express.Router();

const COOKIE_OPTS = {
  httpOnly: true,
  secure: process.env.NODE_ENV === 'production',
  sameSite: 'lax',
  maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days in ms
  path: '/api/v1/auth',
};

// POST /api/v1/auth/login
router.post('/login', auth_limiter, validate(schema.login), async (req, res, next) => {
  try {
    const result = await service.login(req.body.email, req.body.password);

    res.cookie('refresh_token', result.refresh_token, COOKIE_OPTS);
    res.cookie('refresh_jti', result.refresh_jti, COOKIE_OPTS);

    res.json({
      success: true,
      data: {
        access_token: result.access_token,
        user: result.user,
      },
    });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/refresh
router.post('/refresh', auth_limiter, async (req, res, next) => {
  try {
    const refreshToken = req.cookies?.refresh_token;
    if (!refreshToken) {
      return res.status(401).json({ success: false, error: { message: 'No refresh token' } });
    }

    const result = await service.refresh(refreshToken);

    res.cookie('refresh_token', result.refresh_token, COOKIE_OPTS);

    res.json({ success: true, data: { access_token: result.access_token, user: result.user } });
  } catch (err) {
    next(err);
  }
});

// POST /api/v1/auth/logout
router.post('/logout', authenticate, async (req, res, next) => {
  try {
    const refreshJti = req.cookies?.refresh_jti;
    await service.logout(req.user.jti, refreshJti);

    res.clearCookie('refresh_token', { path: '/api/v1/auth' });
    res.clearCookie('refresh_jti', { path: '/api/v1/auth' });

    res.json({ success: true, data: { message: 'Logged out' } });
  } catch (err) {
    next(err);
  }
});

// GET /api/v1/auth/me
router.get('/me', authenticate, async (req, res, next) => {
  try {
    const user = await service.getMe(req.user.id);
    res.json({ success: true, data: user });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
