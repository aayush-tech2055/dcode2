const mongoose = require('mongoose');

const testimonialSchema = new mongoose.Schema({
  // Author information
  author: {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    name: {
      type: String,
      required: true,
      trim: true
    },
    role: {
      type: String,
      required: true,
      trim: true
    },
    avatar: {
      type: String,
      default: null
    }
  },
  
  // Testimonial content
  content: {
    type: String,
    required: true,
    trim: true,
    minlength: 10,
    maxlength: 500
  },
  
  // Rating
  rating: {
    type: Number,
    min: 1,
    max: 5,
    default: 5
  },
  
  // Related mentorship (optional)
  mentorship: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Mentorship',
    default: null
  },
  
  // Status
  status: {
    type: String,
    enum: ['pending', 'approved', 'rejected'],
    default: 'pending'
  },
  
  // Moderation
  moderatedBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  moderatedAt: {
    type: Date,
    default: null
  },
  moderationNotes: {
    type: String,
    default: null
  }
}, {
  timestamps: true
});

// Indexes
testimonialSchema.index({ 'author.userId': 1 });
testimonialSchema.index({ status: 1 });
testimonialSchema.index({ rating: -1 });
testimonialSchema.index({ createdAt: -1 });

// Virtual for isApproved
testimonialSchema.virtual('isApproved').get(function() {
  return this.status === 'approved';
});

// Method to approve testimonial
testimonialSchema.methods.approve = function(moderatorId, notes) {
  this.status = 'approved';
  this.moderatedBy = moderatorId;
  this.moderatedAt = new Date();
  this.moderationNotes = notes;
  return this.save();
};

// Method to reject testimonial
testimonialSchema.methods.reject = function(moderatorId, notes) {
  this.status = 'rejected';
  this.moderatedBy = moderatorId;
  this.moderatedAt = new Date();
  this.moderationNotes = notes;
  return this.save();
};

module.exports = mongoose.model('Testimonial', testimonialSchema);
