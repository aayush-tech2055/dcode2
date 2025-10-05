import mongoose, { Document, Schema } from 'mongoose';

export interface IUser extends Document {
  _id: mongoose.Types.ObjectId;
  email: string;
  username: string;
  displayName: string;
  avatar?: string;
  bio?: string;
  location?: string;
  timezone: string;
  
  // Authentication
  githubId?: string;
  googleId?: string;
  
  // Role and status
  role: 'mentee' | 'mentor' | 'both';
  isActive: boolean;
  isVerified: boolean;
  
  // Profile completion
  profileCompleted: boolean;
  onboardingCompleted: boolean;
  
  // Mentee specific fields
  menteeProfile?: {
    skillLevel: 'beginner' | 'intermediate' | 'advanced';
    interests: string[];
    programmingLanguages: string[];
    goals: string[];
    preferredCommunication: ('chat' | 'video' | 'email')[];
    availability: {
      daysOfWeek: string[];
      timeSlots: string[];
      hoursPerWeek: number;
    };
    learningStyle: 'visual' | 'auditory' | 'kinesthetic' | 'reading-writing';
  };
  
  // Mentor specific fields
  mentorProfile?: {
    expertise: string[];
    programmingLanguages: string[];
    yearsOfExperience: number;
    specializations: string[];
    maxMentees: number;
    currentMenteeCount: number;
    preferredMenteeLevel: ('beginner' | 'intermediate' | 'advanced')[];
    availability: {
      daysOfWeek: string[];
      timeSlots: string[];
      hoursPerWeek: number;
    };
    mentorshipStyle: string;
    openSourceContributions: {
      repositories: string[];
      totalContributions: number;
      languages: string[];
    };
  };
  
  // Achievements and gamification
  achievements: {
    badgeId: string;
    earnedAt: Date;
    title: string;
    description: string;
  }[];
  
  points: number;
  level: number;
  
  // Analytics
  profileViews: number;
  connectionsCount: number;
  
  // Timestamps
  lastActive: Date;
  createdAt: Date;
  updatedAt: Date;

  // Methods
  canMentor(): boolean;
  canBeMentee(): boolean;
  hasMentorCapacity(): boolean;
}

const userSchema = new Schema<IUser>({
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
  displayName: {
    type: String,
    required: true,
    trim: true,
    maxlength: 100
  },
  avatar: {
    type: String,
    default: null
  },
  bio: {
    type: String,
    maxlength: 500
  },
  location: {
    type: String,
    maxlength: 100
  },
  timezone: {
    type: String,
    required: true,
    default: 'UTC'
  },
  
  // Authentication
  githubId: String,
  googleId: String,
  
  // Role and status
  role: {
    type: String,
    enum: ['mentee', 'mentor', 'both'],
    required: true,
    default: 'mentee'
  },
  isActive: {
    type: Boolean,
    default: true
  },
  isVerified: {
    type: Boolean,
    default: false
  },
  
  // Profile completion
  profileCompleted: {
    type: Boolean,
    default: false
  },
  onboardingCompleted: {
    type: Boolean,
    default: false
  },
  
  // Mentee profile
  menteeProfile: {
    skillLevel: {
      type: String,
      enum: ['beginner', 'intermediate', 'advanced']
    },
    interests: [String],
    programmingLanguages: [String],
    goals: [String],
    preferredCommunication: [{
      type: String,
      enum: ['chat', 'video', 'email']
    }],
    availability: {
      daysOfWeek: [String],
      timeSlots: [String],
      hoursPerWeek: {
        type: Number,
        min: 1,
        max: 40
      }
    },
    learningStyle: {
      type: String,
      enum: ['visual', 'auditory', 'kinesthetic', 'reading-writing']
    }
  },
  
  // Mentor profile
  mentorProfile: {
    expertise: [String],
    programmingLanguages: [String],
    yearsOfExperience: {
      type: Number,
      min: 0
    },
    specializations: [String],
    maxMentees: {
      type: Number,
      default: 3,
      min: 1,
      max: 10
    },
    currentMenteeCount: {
      type: Number,
      default: 0,
      min: 0
    },
    preferredMenteeLevel: [{
      type: String,
      enum: ['beginner', 'intermediate', 'advanced']
    }],
    availability: {
      daysOfWeek: [String],
      timeSlots: [String],
      hoursPerWeek: {
        type: Number,
        min: 1,
        max: 40
      }
    },
    mentorshipStyle: String,
    openSourceContributions: {
      repositories: [String],
      totalContributions: {
        type: Number,
        default: 0
      },
      languages: [String]
    }
  },
  
  // Achievements and gamification
  achievements: [{
    badgeId: String,
    earnedAt: {
      type: Date,
      default: Date.now
    },
    title: String,
    description: String
  }],
  
  points: {
    type: Number,
    default: 0,
    min: 0
  },
  level: {
    type: Number,
    default: 1,
    min: 1
  },
  
  // Analytics
  profileViews: {
    type: Number,
    default: 0,
    min: 0
  },
  connectionsCount: {
    type: Number,
    default: 0,
    min: 0
  },
  
  // Timestamps
  lastActive: {
    type: Date,
    default: Date.now
  }
}, {
  timestamps: true
});

// Indexes for better query performance
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ role: 1 });
userSchema.index({ 'menteeProfile.skillLevel': 1 });
userSchema.index({ 'mentorProfile.expertise': 1 });
userSchema.index({ 'mentorProfile.programmingLanguages': 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ createdAt: -1 });

// Virtual for full name
userSchema.virtual('fullName').get(function(this: IUser) {
  return this.displayName || this.username;
});

// Method to check if user can be a mentor
userSchema.methods.canMentor = function(this: IUser): boolean {
  return this.role === 'mentor' || this.role === 'both';
};

// Method to check if user can be a mentee
userSchema.methods.canBeMentee = function(this: IUser): boolean {
  return this.role === 'mentee' || this.role === 'both';
};

// Method to check if mentor has capacity for more mentees
userSchema.methods.hasMentorCapacity = function(this: IUser): boolean {
  if (!this.mentorProfile) return false;
  return this.mentorProfile.currentMenteeCount < this.mentorProfile.maxMentees;
};

export const User = mongoose.model<IUser>('User', userSchema);
export default User;