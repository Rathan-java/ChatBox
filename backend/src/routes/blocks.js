const express = require('express');
const mongoose = require('mongoose');
const Block = require('../models/Block');
const User = require('../models/User');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const blocks = await Block.find({ blockerId: req.userId })
      .populate('blockedId', 'name displayName email avatarUrl')
      .lean();
    const users = blocks
      .filter((b) => b.blockedId)
      .map((b) => ({
        _id: b.blockedId._id,
        name: b.blockedId.name,
        displayName: b.blockedId.displayName || b.blockedId.name,
        email: b.blockedId.email,
        avatarUrl: b.blockedId.avatarUrl,
        blockedAt: b.createdAt,
      }));
    res.json({ users });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { userId } = req.body || {};
    if (!userId || !mongoose.isValidObjectId(userId)) {
      const e = new Error('userId required');
      e.status = 400;
      throw e;
    }
    if (String(userId) === String(req.userId)) {
      const e = new Error('Cannot block yourself');
      e.status = 400;
      throw e;
    }
    const exists = await User.exists({ _id: userId });
    if (!exists) {
      const e = new Error('User not found');
      e.status = 404;
      throw e;
    }
    try {
      await Block.create({ blockerId: req.userId, blockedId: userId });
    } catch (err) {
      if (err && err.code === 11000) {
        // already blocked — idempotent
      } else {
        throw err;
      }
    }
    res.status(201).json({ ok: true });
  } catch (err) {
    next(err);
  }
});

router.delete('/:userId', requireAuth, async (req, res, next) => {
  try {
    const { userId } = req.params;
    if (!mongoose.isValidObjectId(userId)) {
      const e = new Error('Invalid userId');
      e.status = 400;
      throw e;
    }
    await Block.deleteOne({ blockerId: req.userId, blockedId: userId });
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
