const jwt = require('jsonwebtoken');
const Conversation = require('../models/Conversation');
const { isBlockedBetween } = require('../utils/blocks');

const onlineUsers = new Map(); // userId -> Set<socketId>

function attachSocket(io) {
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth && socket.handshake.auth.token;
      if (!token) return next(new Error('Missing token'));
      const payload = jwt.verify(token, process.env.JWT_SECRET);
      socket.userId = String(payload.sub);
      next();
    } catch (err) {
      next(new Error('Auth failed'));
    }
  });

  io.on('connection', (socket) => {
    const userId = socket.userId;
    socket.join(`user:${userId}`);

    if (!onlineUsers.has(userId)) onlineUsers.set(userId, new Set());
    onlineUsers.get(userId).add(socket.id);
    if (onlineUsers.get(userId).size === 1) {
      socket.broadcast.emit('user:online', { userId, online: true });
    }

    socket.on('conversation:join', async ({ conversationId }, ack) => {
      try {
        if (!conversationId) return ack && ack({ ok: false, error: 'conversationId required' });
        const convo = await Conversation.findById(conversationId);
        if (!convo) return ack && ack({ ok: false, error: 'Not found' });
        if (!convo.participants.some((p) => String(p) === userId)) {
          return ack && ack({ ok: false, error: 'Forbidden' });
        }
        socket.join(`convo:${conversationId}`);
        ack && ack({ ok: true });
      } catch (err) {
        ack && ack({ ok: false, error: err.message });
      }
    });

    socket.on('conversation:leave', ({ conversationId }) => {
      if (conversationId) socket.leave(`convo:${conversationId}`);
    });

    socket.on('typing', async ({ conversationId, isTyping }) => {
      if (!conversationId) return;
      try {
        const convo = await Conversation.findById(conversationId);
        if (!convo) return;
        if (!convo.participants.some((p) => String(p) === userId)) return;
        const otherId = convo.participants.find((p) => String(p) !== userId);
        if (await isBlockedBetween(userId, otherId)) return;
        socket.to(`convo:${conversationId}`).emit('typing', {
          conversationId,
          userId,
          isTyping: Boolean(isTyping),
        });
      } catch (_err) {
        // swallow
      }
    });

    socket.on('presence:check', ({ userIds }, ack) => {
      try {
        const list = Array.isArray(userIds) ? userIds : [];
        const online = {};
        for (const id of list) online[id] = onlineUsers.has(String(id));
        ack && ack({ ok: true, online });
      } catch (err) {
        ack && ack({ ok: false, error: err.message });
      }
    });

    socket.on('disconnect', () => {
      const set = onlineUsers.get(userId);
      if (set) {
        set.delete(socket.id);
        if (set.size === 0) {
          onlineUsers.delete(userId);
          socket.broadcast.emit('user:online', { userId, online: false });
        }
      }
    });
  });
}

module.exports = { attachSocket };
