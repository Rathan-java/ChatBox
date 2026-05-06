const mongoose = require('mongoose');

const conversationSchema = new mongoose.Schema(
  {
    participants: {
      type: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length === 2,
        message: 'A conversation must have exactly 2 participants',
      },
      required: true,
    },
    lastMessage: {
      text: { type: String, default: '' },
      type: { type: String, enum: ['text', 'image', 'video', ''], default: '' },
      at: { type: Date, default: null },
    },
    lastReadAt: {
      type: Map,
      of: Date,
      default: () => new Map(),
    },
    hiddenFor: {
      type: Map,
      of: Date,
      default: () => new Map(),
    },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: 'updatedAt' } }
);

conversationSchema.index({ participants: 1 }, { unique: true });
conversationSchema.index({ updatedAt: -1 });

module.exports = mongoose.model('Conversation', conversationSchema);
