const mongoose = require('mongoose');

const shareCodeSchema = new mongoose.Schema({
  code: {
    type: String,
    required: true,
    unique: true
  },
  channelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Channel',
    required: true
  },
  validUntil: {
    type: Date,
    required: true
  },
  maxUses: {
    type: Number,
    required: true
  },
  usedCount: {
    type: Number,
    default: 0
  },
  createTime: {
    type: Date,
    default: Date.now
  }
});

module.exports = mongoose.model('ShareCode', shareCodeSchema);