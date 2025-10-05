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
exports.Mentorship = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const mentorshipSchema = new mongoose_1.Schema({
    mentor: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    mentee: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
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
        max: 52
    },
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
                max: 240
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
mentorshipSchema.index({ mentor: 1, status: 1 });
mentorshipSchema.index({ mentee: 1, status: 1 });
mentorshipSchema.index({ status: 1, createdAt: -1 });
mentorshipSchema.index({ mentor: 1, mentee: 1 }, { unique: true });
mentorshipSchema.index({ mentor: 1, mentee: 1, status: 1 }, {
    unique: true,
    partialFilterExpression: { status: 'active' }
});
mentorshipSchema.virtual('completionPercentage').get(function () {
    if (this.milestones.length === 0)
        return 0;
    const completed = this.milestones.filter(m => m.completed).length;
    return Math.round((completed / this.milestones.length) * 100);
});
mentorshipSchema.virtual('averageRating').get(function () {
    if (this.feedback.length === 0)
        return 0;
    const total = this.feedback.reduce((sum, f) => sum + f.rating, 0);
    return Math.round((total / this.feedback.length) * 10) / 10;
});
mentorshipSchema.methods.canModify = function () {
    return ['pending', 'active'].includes(this.status);
};
mentorshipSchema.methods.isParticipant = function (userId) {
    return this.mentor.toString() === userId || this.mentee.toString() === userId;
};
mentorshipSchema.methods.getOtherParticipant = function (userId) {
    if (this.mentor.toString() === userId)
        return this.mentee;
    if (this.mentee.toString() === userId)
        return this.mentor;
    return null;
};
exports.Mentorship = mongoose_1.default.model('Mentorship', mentorshipSchema);
exports.default = exports.Mentorship;
//# sourceMappingURL=Mentorship.js.map