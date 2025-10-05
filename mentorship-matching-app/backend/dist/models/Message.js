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
exports.Message = void 0;
const mongoose_1 = __importStar(require("mongoose"));
const messageSchema = new mongoose_1.Schema({
    mentorship: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Mentorship',
        required: true
    },
    sender: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    receiver: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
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
    codeMetadata: {
        language: {
            type: String,
            required: function () { return this.type === 'code'; }
        },
        filename: String
    },
    linkMetadata: {
        title: {
            type: String,
            required: function () { return this.type === 'link'; }
        },
        description: String,
        image: String,
        url: {
            type: String,
            required: function () { return this.type === 'link'; }
        }
    },
    replyTo: {
        type: mongoose_1.Schema.Types.ObjectId,
        ref: 'Message'
    },
    systemData: {
        action: String,
        metadata: mongoose_1.Schema.Types.Mixed
    }
}, {
    timestamps: true
});
messageSchema.index({ mentorship: 1, createdAt: -1 });
messageSchema.index({ sender: 1, createdAt: -1 });
messageSchema.index({ receiver: 1, isRead: 1 });
messageSchema.index({ mentorship: 1, sender: 1, receiver: 1 });
messageSchema.virtual('formattedTime').get(function () {
    return this.createdAt.toLocaleTimeString('en-US', {
        hour: '2-digit',
        minute: '2-digit'
    });
});
messageSchema.methods.markAsRead = async function () {
    if (!this.isRead) {
        this.isRead = true;
        this.readAt = new Date();
        await this.save();
    }
};
messageSchema.methods.canEdit = function (userId) {
    const fifteenMinutes = 15 * 60 * 1000;
    const timeDiff = Date.now() - this.createdAt.getTime();
    return this.sender.toString() === userId &&
        timeDiff <= fifteenMinutes &&
        this.type === 'text';
};
exports.Message = mongoose_1.default.model('Message', messageSchema);
exports.default = exports.Message;
//# sourceMappingURL=Message.js.map