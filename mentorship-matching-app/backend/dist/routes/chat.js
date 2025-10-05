"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("@/middleware/auth");
const Message_1 = require("@/models/Message");
const Mentorship_1 = require("@/models/Mentorship");
const server_1 = require("../server");
const mongoose_1 = __importDefault(require("mongoose"));
const router = (0, express_1.Router)();
router.get('/conversations', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const mentorships = await Mentorship_1.Mentorship.find({
            $or: [
                { mentor: user._id },
                { mentee: user._id }
            ],
            status: 'active'
        })
            .populate('mentor', 'username displayName avatar lastActive')
            .populate('mentee', 'username displayName avatar lastActive')
            .sort({ updatedAt: -1 });
        const conversations = await Promise.all(mentorships.map(async (mentorship) => {
            const latestMessage = await Message_1.Message.findOne({
                mentorship: mentorship._id
            })
                .populate('sender', 'username displayName')
                .sort({ createdAt: -1 });
            const unreadCount = await Message_1.Message.countDocuments({
                mentorship: mentorship._id,
                receiver: user._id,
                isRead: false
            });
            const otherParticipant = mentorship.mentor._id.toString() === user._id.toString()
                ? mentorship.mentee
                : mentorship.mentor;
            return {
                mentorshipId: mentorship._id,
                mentorship,
                otherParticipant,
                latestMessage,
                unreadCount,
                updatedAt: mentorship.updatedAt
            };
        }));
        res.json({
            success: true,
            data: {
                conversations,
                total: conversations.length
            }
        });
    }
    catch (error) {
        console.error('Get conversations error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get conversations' }
        });
    }
});
router.get('/messages/:mentorshipId', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { mentorshipId } = req.params;
        const { page = 1, limit = 50 } = req.query;
        if (!mongoose_1.default.Types.ObjectId.isValid(mentorshipId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentorship ID' }
            });
        }
        const mentorship = await Mentorship_1.Mentorship.findById(mentorshipId);
        if (!mentorship || !mentorship.isParticipant(user._id.toString())) {
            return res.status(403).json({
                success: false,
                error: { message: 'Access denied' }
            });
        }
        const pageNum = parseInt(page);
        const limitNum = Math.min(parseInt(limit), 100);
        const skip = (pageNum - 1) * limitNum;
        const messages = await Message_1.Message.find({
            mentorship: mentorshipId
        })
            .populate('sender', 'username displayName avatar')
            .populate('replyTo', 'content sender type')
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limitNum);
        messages.reverse();
        await Message_1.Message.updateMany({
            mentorship: mentorshipId,
            receiver: user._id,
            isRead: false
        }, {
            isRead: true,
            readAt: new Date()
        });
        const total = await Message_1.Message.countDocuments({ mentorship: mentorshipId });
        res.json({
            success: true,
            data: {
                messages,
                pagination: {
                    page: pageNum,
                    limit: limitNum,
                    total,
                    pages: Math.ceil(total / limitNum),
                    hasMore: skip + messages.length < total
                },
                mentorshipId
            }
        });
    }
    catch (error) {
        console.error('Get messages error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get messages' }
        });
    }
});
router.post('/messages', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { mentorshipId, content, type = 'text', replyTo, codeMetadata, attachments } = req.body;
        if (!mentorshipId || !content) {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentorship ID and content are required' }
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(mentorshipId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentorship ID' }
            });
        }
        const mentorship = await Mentorship_1.Mentorship.findById(mentorshipId);
        if (!mentorship || !mentorship.isParticipant(user._id.toString())) {
            return res.status(403).json({
                success: false,
                error: { message: 'Access denied' }
            });
        }
        if (mentorship.status !== 'active') {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentorship is not active' }
            });
        }
        const receiverId = mentorship.getOtherParticipant(user._id.toString());
        if (!receiverId) {
            return res.status(500).json({
                success: false,
                error: { message: 'Could not determine message receiver' }
            });
        }
        if (replyTo && !mongoose_1.default.Types.ObjectId.isValid(replyTo)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid reply-to message ID' }
            });
        }
        const messageData = {
            mentorship: mentorshipId,
            sender: user._id,
            receiver: receiverId,
            content: content.trim(),
            type
        };
        if (replyTo)
            messageData.replyTo = replyTo;
        if (type === 'code' && codeMetadata)
            messageData.codeMetadata = codeMetadata;
        if (attachments && attachments.length > 0)
            messageData.attachments = attachments;
        const message = new Message_1.Message(messageData);
        await message.save();
        await message.populate([
            { path: 'sender', select: 'username displayName avatar' },
            { path: 'receiver', select: 'username displayName avatar' },
            { path: 'replyTo', select: 'content sender type' }
        ]);
        mentorship.updatedAt = new Date();
        await mentorship.save();
        server_1.io.to(`mentorship:${mentorshipId}`).emit('new-message', {
            message,
            mentorshipId
        });
        server_1.io.to(`user:${receiverId}`).emit('new-notification', {
            type: 'new_message',
            message: 'You have a new message',
            data: {
                mentorshipId,
                senderName: user.displayName,
                preview: content.length > 100 ? content.substring(0, 100) + '...' : content
            }
        });
        res.status(201).json({
            success: true,
            data: { message },
            message: 'Message sent successfully'
        });
    }
    catch (error) {
        console.error('Send message error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to send message' }
        });
    }
});
router.put('/messages/:messageId', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { messageId } = req.params;
        const { content } = req.body;
        if (!content || !content.trim()) {
            return res.status(400).json({
                success: false,
                error: { message: 'Content is required' }
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(messageId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid message ID' }
            });
        }
        const message = await Message_1.Message.findById(messageId)
            .populate('sender', 'username displayName avatar');
        if (!message) {
            return res.status(404).json({
                success: false,
                error: { message: 'Message not found' }
            });
        }
        if (!message.canEdit(user._id.toString())) {
            return res.status(403).json({
                success: false,
                error: { message: 'Cannot edit this message' }
            });
        }
        message.content = content.trim();
        message.isEdited = true;
        message.editedAt = new Date();
        await message.save();
        server_1.io.to(`mentorship:${message.mentorship}`).emit('message-edited', {
            messageId: message._id,
            content: message.content,
            editedAt: message.editedAt
        });
        res.json({
            success: true,
            data: { message },
            message: 'Message edited successfully'
        });
    }
    catch (error) {
        console.error('Edit message error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to edit message' }
        });
    }
});
router.delete('/messages/:messageId', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { messageId } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(messageId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid message ID' }
            });
        }
        const message = await Message_1.Message.findById(messageId);
        if (!message) {
            return res.status(404).json({
                success: false,
                error: { message: 'Message not found' }
            });
        }
        const oneHour = 60 * 60 * 1000;
        const timeDiff = Date.now() - message.createdAt.getTime();
        if (message.sender.toString() !== user._id.toString()) {
            return res.status(403).json({
                success: false,
                error: { message: 'Only the sender can delete this message' }
            });
        }
        if (timeDiff > oneHour) {
            return res.status(400).json({
                success: false,
                error: { message: 'Message can only be deleted within 1 hour' }
            });
        }
        message.content = '[Message deleted]';
        message.type = 'system';
        message.systemData = {
            action: 'message_deleted',
            metadata: { deletedBy: user._id, deletedAt: new Date() }
        };
        await message.save();
        server_1.io.to(`mentorship:${message.mentorship}`).emit('message-deleted', {
            messageId: message._id
        });
        res.json({
            success: true,
            message: 'Message deleted successfully'
        });
    }
    catch (error) {
        console.error('Delete message error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to delete message' }
        });
    }
});
router.post('/typing', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { mentorshipId, isTyping } = req.body;
        if (!mentorshipId) {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentorship ID is required' }
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(mentorshipId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentorship ID' }
            });
        }
        const mentorship = await Mentorship_1.Mentorship.findById(mentorshipId);
        if (!mentorship || !mentorship.isParticipant(user._id.toString())) {
            return res.status(403).json({
                success: false,
                error: { message: 'Access denied' }
            });
        }
        server_1.io.to(`mentorship:${mentorshipId}`).emit('user-typing', {
            userId: user._id,
            username: user.displayName,
            isTyping: Boolean(isTyping)
        });
        res.json({
            success: true,
            message: 'Typing status updated'
        });
    }
    catch (error) {
        console.error('Typing indicator error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to update typing status' }
        });
    }
});
router.get('/unread-count', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const unreadCount = await Message_1.Message.countDocuments({
            receiver: user._id,
            isRead: false
        });
        res.json({
            success: true,
            data: { unreadCount }
        });
    }
    catch (error) {
        console.error('Get unread count error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get unread count' }
        });
    }
});
exports.default = router;
//# sourceMappingURL=chat.js.map