"use strict";
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
Object.defineProperty(exports, "__esModule", { value: true });
exports.User = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const userSchema = new mongoose_1.Schema({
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
    githubId: String,
    googleId: String,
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
    profileCompleted: {
        type: Boolean,
        default: false
    },
    onboardingCompleted: {
        type: Boolean,
        default: false
    },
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
    lastActive: {
        type: Date,
        default: Date.now
    }
}, {
    timestamps: true
});
userSchema.index({ email: 1 });
userSchema.index({ username: 1 });
userSchema.index({ role: 1 });
userSchema.index({ 'menteeProfile.skillLevel': 1 });
userSchema.index({ 'mentorProfile.expertise': 1 });
userSchema.index({ 'mentorProfile.programmingLanguages': 1 });
userSchema.index({ isActive: 1 });
userSchema.index({ createdAt: -1 });
userSchema.virtual('fullName').get(function () {
    return this.displayName || this.username;
});
userSchema.methods.canMentor = function () {
    return this.role === 'mentor' || this.role === 'both';
};
userSchema.methods.canBeMentee = function () {
    return this.role === 'mentee' || this.role === 'both';
};
userSchema.methods.hasMentorCapacity = function () {
    if (!this.mentorProfile)
        return false;
    return this.mentorProfile.currentMenteeCount < this.mentorProfile.maxMentees;
};
exports.User = mongoose_1.default.model('User', userSchema);
exports.default = exports.User;
//# sourceMappingURL=User.js.map