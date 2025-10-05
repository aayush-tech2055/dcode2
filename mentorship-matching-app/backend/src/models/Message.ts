import mongoose, { Document, Schema } from 'mongoose';

export interface IMessage extends Document {
  _id: mongoose.Types.ObjectId;
  mentorship: mongoose.Types.ObjectId;
  sender: mongoose.Types.ObjectId;
  receiver: mongoose.Types.ObjectId;
  
  // Message content
  content: string;
  type: 'text' | 'image' | 'file' | 'code' | 'link' | 'system';
  
  // Message metadata
  isRead: boolean;
  readAt?: Date;
  isEdited: boolean;
  editedAt?: Date;
  
  // File attachments (if type is image/file)
  attachments?: {
    url: string;
    filename: string;
    size: number;
    mimeType: string;
  }[];
  
  // Code snippets (if type is code)
  codeMetadata?: {
    language: string;
    filename?: string;
  };
  
  // Link metadata (if type is link)
  linkMetadata?: {
    title: string;
    description?: string;
    image?: string;
    url: string;
  };
  
  // Reply information
  replyTo?: mongoose.Types.ObjectId;
  
  // System message data (if type is system)
  systemData?: {
    action: string;
    metadata: any;
  };
  
  // Timestamps
  createdAt: Date;
  updatedAt: Date;

  // Methods
  markAsRead(): Promise<void>;
  canEdit(userId: string): boolean;
}

const messageSchema = new Schema<IMessage>({
  mentorship: {
    type: Schema.Types.ObjectId,
    ref: 'Mentorship',
    required: true
  },
  sender: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  receiver: {
    type: Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Message content
  content: {
    type: String,
    required: true,
    maxlength: 5000
  },
  type: {
    type: String,
    enum: ['text', 'image', 'file', 'code', 'link', 'system'],
    default: 'text'
  },
  
  // Message metadata
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: Date,
  isEdited: {
    type: Boolean,
    default: false
  },
  editedAt: Date,
  
  // File attachments
  attachments: [{
    url: {
      type: String,
      required: true
    },
    filename: {
      type: String,
      required: true
    },
    size: {
      type: Number,
      required: true,
      min: 0
    },
    mimeType: {
      type: String,
      required: true
    }
  }],
  
  // Code metadata
  codeMetadata: {
    language: {
      type: String,
      required: function() { return this.type === 'code'; }
    },
    filename: String
  },
  
  // Link metadata
  linkMetadata: {
    title: {
      type: String,
      required: function() { return this.type === 'link'; }
    },
    description: String,
    image: String,
    url: {
      type: String,
      required: function() { return this.type === 'link'; }
    }
  },
  
  // Reply information
  replyTo: {
    type: Schema.Types.ObjectId,
    ref: 'Message'
  },
  
  // System message data
  systemData: {
    action: String,
    metadata: Schema.Types.Mixed
  }
}, {
  timestamps: true
});

// Indexes for better query performance
messageSchema.index({ mentorship: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });
messageSchema.index({ receiver: 1, isRead: 1 });
messageSchema.index({ mentorship: 1, sender: 1, receiver: 1 });

// Virtual for formatted timestamp
messageSchema.virtual('formattedTime').get(function(this: IMessage) {
  return this.createdAt.toLocaleTimeString('en-US', {
    hour: '2-digit',
    minute: '2-digit'
  });
});

// Method to mark message as read
messageSchema.methods.markAsRead = async function(this: IMessage) {
  if (!this.isRead) {
    this.isRead = true;
    this.readAt = new Date();
    await this.save();
  }
};

// Method to check if message can be edited
messageSchema.methods.canEdit = function(this: IMessage, userId: string): boolean {
  // Can edit if sender and within 15 minutes
  const fifteenMinutes = 15 * 60 * 1000;
  const timeDiff = Date.now() - this.createdAt.getTime();
  
  return this.sender.toString() === userId && 
         timeDiff <= fifteenMinutes &&
         this.type === 'text';
};

export const Message = mongoose.model<IMessage>('Message', messageSchema);
export default Message;