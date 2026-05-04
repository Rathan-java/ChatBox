const express = require('express');
const mongoose = require('mongoose');
const Conversation = require('../models/Conversation');
const Message = require('../models/Message');
const { requireAuth } = require('../middleware/auth');
const { isBlockedBetween } = require('../utils/blocks');

const router = express.Router();

router.get('/:id/messages', requireAuth, async (req, res, next) => {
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

    const limit = Math.min(parseInt(req.query.limit, 10) || 30, 100);
    const before = req.query.before;
    const filter = { conversationId: convo._id };
    if (before && mongoose.isValidObjectId(before)) {
      filter._id = { $lt: new mongoose.Types.ObjectId(before) };
    }

    const items = await Message.find(filter).sort({ _id: -1 }).limit(limit).lean();
    items.reverse();
    res.json({ messages: items, hasMore: items.length === limit });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/messages', requireAuth, async (req, res, next) => {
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
    const otherId = convo.participants.find((p) => String(p) !== String(req.userId));
    if (await isBlockedBetween(req.userId, otherId)) {
      const e = new Error('Blocked');
      e.status = 403;
      throw e;
    }

    const { type, text, mediaUrl, mediaWidth, mediaHeight, durationMs } = req.body || {};
    if (!['text', 'image', 'video'].includes(type)) {
      const e = new Error('Invalid type');
      e.status = 400;
      throw e;
    }
    if (type === 'text') {
      if (!text || !String(text).trim()) {
        const e = new Error('Empty text');
        e.status = 400;
        throw e;
      }
    } else if (!mediaUrl) {
      const e = new Error('mediaUrl required');
      e.status = 400;
      throw e;
    }

    const msg = await Message.create({
      conversationId: convo._id,
      senderId: req.userId,
      type,
      text: type === 'text' ? String(text).slice(0, 4000) : '',
      mediaUrl: type === 'text' ? '' : String(mediaUrl),
      mediaWidth: mediaWidth || null,
      mediaHeight: mediaHeight || null,
      durationMs: durationMs || null,
    });

    const preview =
      type === 'text'
        ? String(text).slice(0, 200)
        : type === 'image'
          ? '📷 Photo'
          : '🎥 Video';

    convo.lastMessage = { text: preview, type, at: msg.createdAt };
    convo.lastReadAt.set(String(req.userId), msg.createdAt);
    convo.markModified('lastReadAt');
    await convo.save();

    const io = req.app.get('io');
    if (io) {
      io.to(`convo:${convo._id}`).emit('message:new', { message: msg.toObject() });
      io.to(`user:${otherId}`).emit('conversation:bump', {
        conversationId: convo._id,
        lastMessage: convo.lastMessage,
      });
      io.to(`user:${req.userId}`).emit('conversation:bump', {
        conversationId: convo._id,
        lastMessage: convo.lastMessage,
      });
    }

    res.status(201).json({ message: msg.toObject() });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/read', requireAuth, async (req, res, next) => {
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

    const now = new Date();
    convo.lastReadAt.set(String(req.userId), now);
    convo.markModified('lastReadAt');
    await convo.save();

    await Message.updateMany(
      { conversationId: convo._id, senderId: { $ne: req.userId }, readAt: null },
      { $set: { readAt: now } }
    );

    const io = req.app.get('io');
    if (io) {
      io.to(`convo:${convo._id}`).emit('message:read', {
        conversationId: convo._id,
        readerId: req.userId,
        at: now,
      });
    }

    res.json({ ok: true, at: now });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
