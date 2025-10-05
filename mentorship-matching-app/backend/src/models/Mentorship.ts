import mongoose, { Document, Schema } from 'mongoose';

export interface IMentorship extends Document {
  _id: mongoose.Types.ObjectId;
  mentor: mongoose.Types.ObjectId;
  mentee: mongoose.Types.ObjectId;
  
  // Status and lifecycle
  status: 'pending' | 'active' | 'completed' | 'cancelled' | 'declined';
  requestedAt: Date;
  acceptedAt?: Date;
  completedAt?: Date;
  
  // Details
  title: string;
  description?: string;
  goals: string[];
  duration?: number; // in weeks
  
  // Communication preferences
  preferredCommunication: ('chat' | 'video' | 'email')[];
  scheduledSessions: {
    date: Date;
    duration: number; // in minutes
    type: 'chat' | 'video' | 'in-person';
    notes?: string;
    completed: boolean;
  }[];
  
  // Progress tracking
  milestones: {
    title: string;
    description: string;
    completed: boolean;
    completedAt?: Date;
  }[];
  
  // Feedback and ratings
  feedback: {
    from: 'mentor' | 'mentee';
    rating: number; // 1-5
    comment: string;
    createdAt: Date;
  }[];
  
  // Analytics
  totalSessions: number;
  totalDuration: number; // in minutes
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;

  // Methods
  canModify(): boolean;
  isParticipant(userId: string): boolean;
  getOtherParticipant(userId: string): mongoose.Types.ObjectId | null;
}

const mentorshipSchema = new Schema<IMentorship>({
  mentor: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  mentee: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Status and lifecycle
  status: {
    type: String,
    enum: ['pending', 'active', 'completed', 'cancelled', 'declined'],
    default: 'pending'
  },
  requestedAt: {
    type: Date,
    default: Date.now
  },
  acceptedAt: Date,
  completedAt: Date,
  
  // Details
  title: {
    type: String,
    required: true,
    maxlength: 200
  },
  description: {
    type: String,
    maxlength: 1000
  },
  goals: [{
    type: String,
    maxlength: 200
  }],
  duration: {
    type: Number,
    min: 1,
    max: 52 // max 1 year
  },
  
  // Communication preferences
  preferredCommunication: [{
    type: String,
    enum: ['chat', 'video', 'email']
  }],
  scheduledSessions: [{
    date: {
      type: Date,
      required: true
    },
    duration: {
      type: Number,
      required: true,
      min: 15,
      max: 240 // max 4 hours
    },
    type: {
      type: String,
      enum: ['chat', 'video', 'in-person'],
      required: true
    },
    notes: String,
    completed: {
      type: Boolean,
      default: false
    }
  }],
  
  // Progress tracking
  milestones: [{
    title: {
      type: String,
      required: true,
      maxlength: 200
    },
    description: {
      type: String,
      maxlength: 500
    },
    completed: {
      type: Boolean,
      default: false
    },
    completedAt: Date
  }],
  
  // Feedback and ratings
  feedback: [{
    from: {
      type: String,
      enum: ['mentor', 'mentee'],
      required: true
    },
    rating: {
      type: Number,
      required: true,
      min: 1,
      max: 5
    },
    comment: {
      type: String,
      required: true,
      maxlength: 1000
    },
    createdAt: {
      type: Date,
      default: Date.now
    }
  }],
  
  // Analytics
  totalSessions: {
    type: Number,
    default: 0,
    min: 0
  },
  totalDuration: {
    type: Number,
    default: 0,
    min: 0
  }
}, {
  timestamps: true
});

// Indexes for better query performance
mentorshipSchema.index({ mentor: 1, status: 1 });
mentorshipSchema.index({ mentee: 1, status: 1 });
mentorshipSchema.index({ status: 1, createdAt: -1 });
mentorshipSchema.index({ mentor: 1, mentee: 1 }, { unique: true });

// Prevent duplicate active mentorships between same mentor-mentee pair
mentorshipSchema.index(
  { mentor: 1, mentee: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' }
  }
);

// Virtual for completion percentage
mentorshipSchema.virtual('completionPercentage').get(function(this: IMentorship) {
  if (this.milestones.length === 0) return 0;
  const completed = this.milestones.filter(m => m.completed).length;
  return Math.round((completed / this.milestones.length) * 100);
});

// Virtual for average rating
mentorshipSchema.virtual('averageRating').get(function(this: IMentorship) {
  if (this.feedback.length === 0) return 0;
  const total = this.feedback.reduce((sum, f) => sum + f.rating, 0);
  return Math.round((total / this.feedback.length) * 10) / 10;
});

// Method to check if mentorship can be modified
mentorshipSchema.methods.canModify = function(this: IMentorship): boolean {
  return ['pending', 'active'].includes(this.status);
};

// Method to check if user is participant
mentorshipSchema.methods.isParticipant = function(this: IMentorship, userId: string): boolean {
  return this.mentor.toString() === userId || this.mentee.toString() === userId;
};

// Method to get the other participant
mentorshipSchema.methods.getOtherParticipant = function(this: IMentorship, userId: string): mongoose.Types.ObjectId | null {
  if (this.mentor.toString() === userId) return this.mentee;
  if (this.mentee.toString() === userId) return this.mentor;
  return null;
};

export const Mentorship = mongoose.model<IMentorship>('Mentorship', mentorshipSchema);
export default Mentorship;