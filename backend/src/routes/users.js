const express = require('express');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');
const { blockedUserIdsAround } = require('../utils/blocks');

const router = express.Router();

function escapeRegex(s) {
  return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

router.get('/search', requireAuth, async (req, res, next) => {
  try {
    const q = String(req.query.q || '').trim();
    if (!q) return res.json({ users: [] });

    const blocked = await blockedUserIdsAround(req.userId);
    const exclude = new Set([String(req.userId), ...blocked]);
    const re = new RegExp(escapeRegex(q), 'i');

    const users = await User.find({
      _id: { $nin: Array.from(exclude) },
      $or: [{ name: re }, { displayName: re }, { email: re }],
    })
      .limit(20)
      .lean();

    res.json({
      users: users.map((u) => ({
        _id: u._id,
        email: u.email,
        name: u.name,
        avatarUrl: u.avatarUrl,
        displayName: u.displayName || u.name,
        bio: u.bio || '',
      })),
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const user = await User.findById(req.params.id);
    if (!user) {
      const e = new Error('User not found');
      e.status = 404;
      throw e;
    }
    res.json({ user: user.toPublic() });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
