const Block = require('../models/Block');

async function isBlockedBetween(a, b) {
  const exists = await Block.findOne({
    $or: [
      { blockerId: a, blockedId: b },
      { blockerId: b, blockedId: a },
    ],
  }).lean();
  return Boolean(exists);
}

async function blockedUserIdsAround(userId) {
  const blocks = await Block.find({
    $or: [{ blockerId: userId }, { blockedId: userId }],
  }).lean();
  const ids = new Set();
  for (const b of blocks) {
    const other = String(b.blockerId) === String(userId) ? b.blockedId : b.blockerId;
    ids.add(String(other));
  }
  return ids;
}

module.exports = { isBlockedBetween, blockedUserIdsAround };
