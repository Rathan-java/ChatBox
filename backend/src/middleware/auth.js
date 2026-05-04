const jwt = require('jsonwebtoken');
const User = require('../models/User');

async function requireAuth(req, _res, next) {
  try {
    const header = req.headers.authorization || '';
    const token = header.startsWith('Bearer ') ? header.slice(7) : null;
    if (!token) {
      const e = new Error('Missing authorization');
      e.status = 401;
      throw e;
    }
    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(payload.sub);
    if (!user) {
      const e = new Error('User not found');
      e.status = 401;
      throw e;
    }
    req.user = user;
    req.userId = String(user._id);
    next();
  } catch (err) {
    if (!err.status) err.status = 401;
    next(err);
  }
}

function signJwt(userId) {
  return jwt.sign({ sub: String(userId) }, process.env.JWT_SECRET, { expiresIn: '30d' });
}

module.exports = { requireAuth, signJwt };
