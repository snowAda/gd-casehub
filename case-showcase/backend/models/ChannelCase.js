const mongoose = require('mongoose');

const channelCaseSchema = new mongoose.Schema({
  channelId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Channel',
    required: true
  },
  caseId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Case',
    required: true
  }
});

module.exports = mongoose.model('ChannelCase', channelCaseSchema);