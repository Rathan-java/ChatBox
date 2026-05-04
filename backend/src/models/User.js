const mongoose = require('mongoose');

const userSchema = new mongoose.Schema(
  {
    googleId: { type: String, required: true, unique: true, index: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    name: { type: String, required: true },
    avatarUrl: { type: String, default: '' },
    displayName: { type: String, default: '', maxlength: 40 },
    bio: { type: String, default: '', maxlength: 200 },
  },
  { timestamps: { createdAt: 'createdAt', updatedAt: false } }
);

userSchema.pre('save', function (next) {
  if (!this.displayName) this.displayName = this.name;
  next();
});

userSchema.methods.toPublic = function () {
  return {
    _id: this._id,
    email: this.email,
    name: this.name,
    avatarUrl: this.avatarUrl,
    displayName: this.displayName || this.name,
    bio: this.bio || '',
    createdAt: this.createdAt,
  };
};

module.exports = mongoose.model('User', userSchema);
