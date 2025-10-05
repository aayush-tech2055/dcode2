const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  // Basic Information
  email: {
    type: String,
    required: true,
    unique: true,
    lowercase: true,
    trim: true
  },
  username: {
    type: String,
    required: true,
    unique: true,
    trim: true,
    minlength: 3,
    maxlength: 30
  },
  firstName: {
    type: String,
    required: true,
    trim: true
  },
  lastName: {
    type: String,
    required: true,
    trim: true
  },
  avatar: {
    type: String,
    default: null
  },
  
  // Role and Status
  role: {
    type: String,
    enum: ['mentee', 'mentor', 'both'],
    default: 'mentee'
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'suspended'],
    default: 'active'
  },
  
  // Profile Information
  bio: {
    type: String,
    maxlength: 500,
    default: ''
  },
  location: {
    type: String,
    default: ''
  },
  timezone: {
    type: String,
    default: 'UTC'
  },
  languages: [{
    type: String,
    trim: true
  }],
  
  // Skills and Interests
  skills: [{
    name: {
      type: String,
      required: true,
      trim: true
    },
    level: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced', 'expert'],
      default: 'beginner'
    }
  }],
  interests: [{
    type: String,
    trim: true
  }],
  techStack: [{
    type: String,
    trim: true
  }],
  
  // GitHub Integration
  githubProfile: {
    username: String,
    avatar: String,
    publicRepos: Number,
    followers: Number,
    following: Number,
    contributions: Number
  },
  
  // Mentorship Preferences
  mentorshipPreferences: {
    // For mentees
    preferredMentorTypes: [{
      type: String,
      enum: ['industry-expert', 'academic', 'peer', 'any']
    }],
    learningGoals: [{
      type: String,
      trim: true
    }],
    availability: {
      timeSlots: [{
        day: {
          type: String,
          enum: ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday']
        },
        startTime: String,
        endTime: String
      }],
      timezone: String
    },
    
    // For mentors
    mentorProfile: {
      experience: {
        type: String,
        enum: ['0-1', '1-3', '3-5', '5-10', '10+'],
        default: '0-1'
      },
      specialties: [{
        type: String,
        trim: true
      }],
      maxMentees: {
        type: Number,
        default: 3,
        min: 1,
        max: 10
      },
      preferredMenteeLevel: {
        type: String,
        enum: ['beginner', 'intermediate', 'advanced', 'any'],
        default: 'any'
      }
    }
  },
  
  // Authentication
  password: {
    type: String,
    minlength: 6
  },
  oauthProviders: {
    github: {
      id: String,
      username: String,
      avatar: String
    },
    google: {
      id: String,
      email: String,
      name: String,
      picture: String
    }
  },
  
  // Statistics
  stats: {
    mentorshipCount: {
      type: Number,
      default: 0
    },
    rating: {
      average: {
        type: Number,
        default: 0,
        min: 0,
        max: 5
      },
      count: {
        type: Number,
        default: 0
      }
    },
    badges: [{
      type: String,
      trim: true
    }]
  },
  
  // Settings
  settings: {
    emailNotifications: {
      type: Boolean,
      default: true
    },
    publicProfile: {
      type: Boolean,
      default: true
    },
    showEmail: {
      type: Boolean,
      default: false
    }
  },
  
  // Timestamps
  lastActive: {
    type: Date,
    default: Date.now
  },
  emailVerified: {
    type: Boolean,
    default: false
  },
  emailVerificationToken: String,
  passwordResetToken: String,
  passwordResetExpires: Date
}, {
  timestamps: true
});

// Indexes for better performance
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ role: 1 });
userSchema.index({ 'skills.name': 1 });
userSchema.index({ 'interests': 1 });
userSchema.index({ 'techStack': 1 });
userSchema.index({ 'mentorshipPreferences.availability.timeSlots.day': 1 });

// Pre-save middleware to hash password
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (error) {
    next(error);
  }
});

// Method to compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

// Method to get public profile
userSchema.methods.getPublicProfile = function() {
  const userObj = this.toObject();
  delete userObj.password;
  delete userObj.emailVerificationToken;
  delete userObj.passwordResetToken;
  delete userObj.passwordResetExpires;
  
  if (!this.settings.publicProfile) {
    delete userObj.email;
    delete userObj.location;
  }
  
  if (!this.settings.showEmail) {
    delete userObj.email;
  }
  
  return userObj;
};

// Virtual for full name
userSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Virtual for isMentor
userSchema.virtual('isMentor').get(function() {
  return this.role === 'mentor' || this.role === 'both';
});

// Virtual for isMentee
userSchema.virtual('isMentee').get(function() {
  return this.role === 'mentee' || this.role === 'both';
});

module.exports = mongoose.model('User', userSchema);
