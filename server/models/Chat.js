const mongoose = require('mongoose');

const chatSchema = new mongoose.Schema({
  // Chat participants
  participants: [{
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    role: {
      type: String,
      enum: ['mentor', 'mentee', 'observer'],
      required: true
    },
    joinedAt: {
      type: Date,
      default: Date.now
    },
    lastSeen: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Chat metadata
  mentorship: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Mentorship',
    required: true
  },
  
  // Chat settings
  settings: {
    isActive: {
      type: Boolean,
      default: true
    },
    allowFileSharing: {
      type: Boolean,
      default: true
    },
    maxFileSize: {
      type: Number,
      default: 10485760 // 10MB in bytes
    },
    allowedFileTypes: [{
      type: String,
      trim: true
    }]
  },
  
  // Messages
  messages: [{
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    content: {
      type: String,
      required: true,
      maxlength: 2000
    },
    type: {
      type: String,
      enum: ['text', 'file', 'image', 'code', 'system'],
      default: 'text'
    },
    attachments: [{
      filename: String,
      originalName: String,
      mimeType: String,
      size: Number,
      url: String,
      uploadedAt: {
        type: Date,
        default: Date.now
      }
    }],
    replyTo: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Message'
    },
    edited: {
      type: Boolean,
      default: false
    },
    editedAt: Date,
    deleted: {
      type: Boolean,
      default: false
    },
    deletedAt: Date,
    readBy: [{
      user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      },
      readAt: {
        type: Date,
        default: Date.now
      }
    }],
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Chat statistics
  stats: {
    totalMessages: {
      type: Number,
      default: 0
    },
    totalFiles: {
      type: Number,
      default: 0
    },
    lastActivity: {
      type: Date,
      default: Date.now
    }
  }
}, {
  timestamps: true
});

// Indexes
chatSchema.index({ mentorship: 1 });
chatSchema.index({ 'participants.user': 1 });
chatSchema.index({ 'messages.createdAt': -1 });
chatSchema.index({ 'stats.lastActivity': -1 });

// Virtual for unread count per user
chatSchema.methods.getUnreadCount = function(userId) {
  const userLastSeen = this.participants.find(p => p.user.toString() === userId.toString())?.lastSeen;
  if (!userLastSeen) return 0;
  
  return this.messages.filter(message => 
    message.sender.toString() !== userId.toString() &&
    message.createdAt > userLastSeen &&
    !message.deleted
  ).length;
};

// Method to add message
chatSchema.methods.addMessage = function(messageData) {
  const message = {
    ...messageData,
    createdAt: new Date(),
    readBy: [{
      user: messageData.sender,
      readAt: new Date()
    }]
  };
  
  this.messages.push(message);
  this.stats.totalMessages += 1;
  this.stats.lastActivity = new Date();
  
  if (messageData.type === 'file' || messageData.type === 'image') {
    this.stats.totalFiles += 1;
  }
  
  return this.save();
};

// Method to mark messages as read
chatSchema.methods.markAsRead = function(userId) {
  const participant = this.participants.find(p => p.user.toString() === userId.toString());
  if (participant) {
    participant.lastSeen = new Date();
  }
  
  // Mark unread messages as read
  this.messages.forEach(message => {
    if (message.sender.toString() !== userId.toString()) {
      const existingRead = message.readBy.find(r => r.user.toString() === userId.toString());
      if (!existingRead) {
        message.readBy.push({
          user: userId,
          readAt: new Date()
        });
      }
    }
  });
  
  return this.save();
};

// Method to get recent messages
chatSchema.methods.getRecentMessages = function(limit = 50) {
  return this.messages
    .filter(message => !message.deleted)
    .sort((a, b) => b.createdAt - a.createdAt)
    .slice(0, limit)
    .reverse();
};

// Pre-save middleware to update stats
chatSchema.pre('save', function(next) {
  if (this.isModified('messages')) {
    this.stats.totalMessages = this.messages.filter(m => !m.deleted).length;
    this.stats.totalFiles = this.messages.filter(m => 
      (m.type === 'file' || m.type === 'image') && !m.deleted
    ).length;
    
    if (this.messages.length > 0) {
      this.stats.lastActivity = this.messages[this.messages.length - 1].createdAt;
    }
  }
  next();
});

module.exports = mongoose.model('Chat', chatSchema);
