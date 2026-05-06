const express = require('express');
const { OAuth2Client } = require('google-auth-library');
const User = require('../models/User');
const { requireAuth, signJwt } = require('../middleware/auth');

const router = express.Router();
const googleClient = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);

router.post('/google', async (req, res, next) => {
  try {
    const { idToken } = req.body || {};
    if (!idToken) {
      const e = new Error('idToken required');
      e.status = 400;
      throw e;
    }
    const ticket = await googleClient.verifyIdToken({
      idToken,
      audience: process.env.GOOGLE_CLIENT_ID,
    });
    const payload = ticket.getPayload();
    if (!payload || !payload.sub || !payload.email) {
      const e = new Error('Invalid Google token');
      e.status = 401;
      throw e;
    }

    let user = await User.findOne({ googleId: payload.sub });
    if (!user) {
      user = await User.create({
        googleId: payload.sub,
        email: payload.email.toLowerCase(),
        name: payload.name || payload.email,
        avatarUrl: payload.picture || '',
        displayName: payload.name || payload.email,
      });
    } else {
      // Note: avatarUrl is intentionally NOT overwritten from Google on subsequent
      // logins, so a user-uploaded photo persists. Only the legal `name` field
      // tracks Google.
      let dirty = false;
      if (payload.name && payload.name !== user.name) {
        user.name = payload.name;
        dirty = true;
      }
      if (dirty) await user.save();
    }

    const token = signJwt(user._id);
    res.json({ token, user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

router.get('/me', requireAuth, (req, res) => {
  res.json({ user: req.user.toPublic() });
});

router.patch('/me', requireAuth, async (req, res, next) => {
  try {
    const { displayName, bio, avatarUrl } = req.body || {};
    if (typeof displayName === 'string') {
      const v = displayName.trim().slice(0, 40);
      req.user.displayName = v || req.user.name;
    }
    if (typeof bio === 'string') {
      req.user.bio = bio.trim().slice(0, 200);
    }
    if (typeof avatarUrl === 'string') {
      const v = avatarUrl.trim();
      if (v && !/^https:\/\//i.test(v)) {
        const e = new Error('avatarUrl must be an HTTPS URL');
        e.status = 400;
        throw e;
      }
      req.user.avatarUrl = v;
    }
    await req.user.save();
    res.json({ user: req.user.toPublic() });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
