const express = require('express');
const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const User = require('../models/User');
const Block = require('../models/Block');
const { requireAuth } = require('../middleware/auth');
const { isBlockedBetween, blockedUserIdsAround } = require('../utils/blocks');

const router = express.Router();

function sortPair(a, b) {
  const ai = String(a);
  const bi = String(b);
  return ai < bi ? [a, b] : [b, a];
}

router.get('/', requireAuth, async (req, res, next) => {
  try {
    const myId = req.userId;

    const blocksByMe = await Block.find({ blockerId: myId }).select('blockedId').lean();
    const hiddenByMe = new Set(blocksByMe.map((b) => String(b.blockedId)));

    const blocksAgainstMe = await Block.find({ blockedId: myId }).select('blockerId').lean();
    const hidersOfMe = new Set(blocksAgainstMe.map((b) => String(b.blockerId)));

    const conversations = await Conversation.find({ participants: myId })
      .sort({ updatedAt: -1 })
      .populate('participants', 'name displayName avatarUrl email')
      .lean();

    const visible = [];
    for (const c of conversations) {
      const other = c.participants.find((p) => String(p._id) !== String(myId));
      if (!other) continue;
      if (hidersOfMe.has(String(other._id))) continue;

      // Soft-delete (hidden by me): hide the conversation only as long as nothing
      // newer than the hide timestamp has happened. Any subsequent message brings
      // it back automatically (POST /messages also clears hiddenFor).
      const hiddenAt = c.hiddenFor && c.hiddenFor[String(myId)];
      if (hiddenAt) {
        const lastAt = c.lastMessage && c.lastMessage.at ? new Date(c.lastMessage.at) : null;
        if (!lastAt || lastAt <= new Date(hiddenAt)) continue;
      }

      const lastReadAt = c.lastReadAt && c.lastReadAt[String(myId)];
      let unread = 0;
      if (c.lastMessage && c.lastMessage.at) {
        const since = lastReadAt ? new Date(lastReadAt) : new Date(0);
        unread = await Message.countDocuments({
          conversationId: c._id,
          senderId: { $ne: myId },
          createdAt: { $gt: since },
          deletedAt: null,
        });
      }
      visible.push({
        _id: c._id,
        other: {
          _id: other._id,
          name: other.name,
          displayName: other.displayName || other.name,
          avatarUrl: other.avatarUrl,
          email: other.email,
        },
        lastMessage: c.lastMessage || null,
        unread,
        updatedAt: c.updatedAt,
        iBlocked: hiddenByMe.has(String(other._id)),
      });
    }

    res.json({ conversations: visible });
  } catch (err) {
    next(err);
  }
});

router.post('/', requireAuth, async (req, res, next) => {
  try {
    const { otherUserId } = req.body || {};
    if (!otherUserId || !mongoose.isValidObjectId(otherUserId)) {
      const e = new Error('otherUserId required');
      e.status = 400;
      throw e;
    }
    if (String(otherUserId) === String(req.userId)) {
      const e = new Error('Cannot start a conversation with yourself');
      e.status = 400;
      throw e;
    }
    const other = await User.findById(otherUserId);
    if (!other) {
      const e = new Error('Other user not found');
      e.status = 404;
      throw e;
    }
    if (await isBlockedBetween(req.userId, otherUserId)) {
      const e = new Error('Blocked');
      e.status = 403;
      throw e;
    }

    const [a, b] = sortPair(req.userId, otherUserId);

    let convo = await Conversation.findOne({ participants: [a, b] });
    if (!convo) {
      try {
        convo = await Conversation.create({ participants: [a, b] });
      } catch (err) {
        if (err && err.code === 11000) {
          convo = await Conversation.findOne({ participants: [a, b] });
        } else {
          throw err;
        }
      }
    }

    res.json({
      conversation: {
        _id: convo._id,
        other: {
          _id: other._id,
          name: other.name,
          displayName: other.displayName || other.name,
          avatarUrl: other.avatarUrl,
          email: other.email,
        },
        lastMessage: convo.lastMessage || null,
        updatedAt: convo.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.get('/:id', requireAuth, async (req, res, next) => {
  try {
    const convo = await Conversation.findById(req.params.id)
      .populate('participants', 'name displayName avatarUrl email')
      .lean();
    if (!convo) {
      const e = new Error('Conversation not found');
      e.status = 404;
      throw e;
    }
    const isMember = convo.participants.some((p) => String(p._id) === String(req.userId));
    if (!isMember) {
      const e = new Error('Forbidden');
      e.status = 403;
      throw e;
    }
    const other = convo.participants.find((p) => String(p._id) !== String(req.userId));

    const blockedAround = await blockedUserIdsAround(req.userId);
    const isBlocked = blockedAround.has(String(other._id));
    const block = await Block.findOne({ blockerId: req.userId, blockedId: other._id }).lean();
    const iBlocked = Boolean(block);

    res.json({
      conversation: {
        _id: convo._id,
        other: {
          _id: other._id,
          name: other.name,
          displayName: other.displayName || other.name,
          avatarUrl: other.avatarUrl,
          email: other.email,
        },
        isBlocked,
        iBlocked,
        lastMessage: convo.lastMessage || null,
        updatedAt: convo.updatedAt,
      },
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', requireAuth, async (req, res, next) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      const e = new Error('Invalid conversation id');
      e.status = 400;
      throw e;
    }
    const convo = await Conversation.findById(id);
    if (!convo) {
      const e = new Error('Conversation not found');
      e.status = 404;
      throw e;
    }
    if (!convo.participants.some((p) => String(p) === String(req.userId))) {
      const e = new Error('Forbidden');
      e.status = 403;
      throw e;
    }
    convo.hiddenFor.set(String(req.userId), new Date());
    convo.markModified('hiddenFor');
    await convo.save();
    res.json({ ok: true });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
