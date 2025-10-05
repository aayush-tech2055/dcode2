const mongoose = require('mongoose');

const mentorshipSchema = new mongoose.Schema({
  // Participants
  mentor: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  mentee: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Mentorship Details
  status: {
    type: String,
    enum: ['pending', 'active', 'completed', 'cancelled', 'paused'],
    default: 'pending'
  },
  title: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  description: {
    type: String,
    required: true,
    maxlength: 1000
  },
  
  // Goals and Objectives
  goals: [{
    title: {
      type: String,
      required: true,
      trim: true
    },
    description: String,
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: Date,
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Duration and Schedule
  duration: {
    startDate: {
      type: Date,
      required: true
    },
    endDate: {
      type: Date,
      required: true
    },
    estimatedDuration: {
      type: Number, // in weeks
      default: 8
    }
  },
  
  // Communication
  communicationPreferences: {
    primaryMethod: {
      type: String,
      enum: ['chat', 'email', 'video', 'phone'],
      default: 'chat'
    },
    frequency: {
      type: String,
      enum: ['daily', 'weekly', 'bi-weekly', 'monthly'],
      default: 'weekly'
    },
    timezone: String
  },
  
  // Sessions
  sessions: [{
    scheduledAt: {
      type: Date,
      required: true
    },
    duration: {
      type: Number, // in minutes
      default: 60
    },
    status: {
      type: String,
      enum: ['scheduled', 'completed', 'cancelled', 'rescheduled'],
      default: 'scheduled'
    },
    notes: String,
    feedback: {
      mentor: {
        rating: {
          type: Number,
          min: 1,
          max: 5
        },
        comment: String
      },
      mentee: {
        rating: {
          type: Number,
          min: 1,
          max: 5
        },
        comment: String
      }
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Resources and Materials
  resources: [{
    title: {
      type: String,
      required: true,
      trim: true
    },
    type: {
      type: String,
      enum: ['document', 'video', 'link', 'code', 'other'],
      default: 'document'
    },
    url: String,
    description: String,
    uploadedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    uploadedAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Progress Tracking
  progress: {
    milestones: [{
      title: {
        type: String,
        required: true,
        trim: true
      },
      description: String,
      completed: {
        type: Boolean,
        default: false
      },
      completedAt: Date,
      createdAt: {
        type: Date,
        default: Date.now
      }
    }],
    overallProgress: {
      type: Number,
      min: 0,
      max: 100,
      default: 0
    },
    lastUpdated: {
      type: Date,
      default: Date.now
    }
  },
  
  // Feedback and Reviews
  reviews: {
    mentorReview: {
      rating: {
        type: Number,
        min: 1,
        max: 5
      },
      comment: String,
      submittedAt: Date
    },
    menteeReview: {
      rating: {
        type: Number,
        min: 1,
        max: 5
      },
      comment: String,
      submittedAt: Date
    }
  },
  
  // Matching Information
  matchingInfo: {
    algorithmScore: Number,
    matchedAt: {
      type: Date,
      default: Date.now
    },
    matchReasons: [{
      type: String,
      trim: true
    }]
  },
  
  // Additional Settings
  settings: {
    isPublic: {
      type: Boolean,
      default: false
    },
    allowObservers: {
      type: Boolean,
      default: false
    },
    observers: [{
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    }]
  }
}, {
  timestamps: true
});

// Indexes
mentorshipSchema.index({ mentor: 1, status: 1 });
mentorshipSchema.index({ mentee: 1, status: 1 });
mentorshipSchema.index({ status: 1 });
mentorshipSchema.index({ 'duration.startDate': 1, 'duration.endDate': 1 });
mentorshipSchema.index({ createdAt: -1 });

// Virtual for duration in days
mentorshipSchema.virtual('durationInDays').get(function() {
  const diffTime = Math.abs(this.duration.endDate - this.duration.startDate);
  return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
});

// Virtual for isActive
mentorshipSchema.virtual('isActive').get(function() {
  return this.status === 'active';
});

// Virtual for isCompleted
mentorshipSchema.virtual('isCompleted').get(function() {
  return this.status === 'completed';
});

// Method to calculate overall progress
mentorshipSchema.methods.calculateProgress = function() {
  const totalGoals = this.goals.length;
  const completedGoals = this.goals.filter(goal => goal.completed).length;
  
  const totalMilestones = this.progress.milestones.length;
  const completedMilestones = this.progress.milestones.filter(milestone => milestone.completed).length;
  
  if (totalGoals === 0 && totalMilestones === 0) {
    return 0;
  }
  
  const goalProgress = totalGoals > 0 ? (completedGoals / totalGoals) * 50 : 0;
  const milestoneProgress = totalMilestones > 0 ? (completedMilestones / totalMilestones) * 50 : 0;
  
  return Math.round(goalProgress + milestoneProgress);
};

// Method to add session
mentorshipSchema.methods.addSession = function(sessionData) {
  this.sessions.push({
    ...sessionData,
    createdAt: new Date()
  });
  return this.save();
};

// Method to update progress
mentorshipSchema.methods.updateProgress = function() {
  this.progress.overallProgress = this.calculateProgress();
  this.progress.lastUpdated = new Date();
  return this.save();
};

module.exports = mongoose.model('Mentorship', mentorshipSchema);
