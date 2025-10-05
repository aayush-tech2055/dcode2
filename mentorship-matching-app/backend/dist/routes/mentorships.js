"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("@/middleware/auth");
const Mentorship_1 = require("@/models/Mentorship");
const User_1 = require("@/models/User");
const matching_1 = require("@/utils/matching");
const mongoose_1 = __importDefault(require("mongoose"));
const router = (0, express_1.Router)();
router.get('/matches', auth_1.authenticate, auth_1.requireCompleteProfile, async (req, res) => {
    try {
        const user = req.user;
        const { limit = 10, type } = req.query;
        const limitNum = Math.min(parseInt(limit) || 10, 50);
        let matches = [];
        let users = [];
        if (user.role === 'mentee' || (user.role === 'both' && (!type || type === 'mentor'))) {
            users = await User_1.User.find({
                role: { $in: ['mentor', 'both'] },
                isActive: true,
                profileCompleted: true,
                _id: { $ne: user._id },
                'mentorProfile.currentMenteeCount': {
                    $lt: { $expr: { $ifNull: ['$mentorProfile.maxMentees', 3] } }
                }
            }).limit(100);
            matches = (0, matching_1.findBestMatches)(user, users, limitNum);
            const mentorIds = matches.map(m => new mongoose_1.default.Types.ObjectId(m.userId));
            const mentorsData = await User_1.User.find({ _id: { $in: mentorIds } })
                .select('username displayName avatar bio location mentorProfile achievements points level profileViews connectionsCount createdAt');
            matches = matches.map(match => {
                const mentorData = mentorsData.find(m => m._id.toString() === match.userId);
                return {
                    ...match,
                    user: mentorData
                };
            });
        }
        if (user.role === 'mentor' || (user.role === 'both' && type === 'mentee')) {
            users = await User_1.User.find({
                role: { $in: ['mentee', 'both'] },
                isActive: true,
                profileCompleted: true,
                _id: { $ne: user._id }
            }).limit(100);
            matches = (0, matching_1.findCompatibleMentees)(user, users, limitNum);
            const menteeIds = matches.map(m => new mongoose_1.default.Types.ObjectId(m.userId));
            const menteesData = await User_1.User.find({ _id: { $in: menteeIds } })
                .select('username displayName avatar bio location menteeProfile achievements points level profileViews connectionsCount createdAt');
            matches = matches.map(match => {
                const menteeData = menteesData.find(m => m._id.toString() === match.userId);
                return {
                    ...match,
                    user: menteeData
                };
            });
        }
        res.json({
            success: true,
            data: {
                matches,
                total: matches.length,
                role: user.role,
                searchType: type || (user.role === 'mentor' ? 'mentee' : 'mentor')
            }
        });
    }
    catch (error) {
        console.error('Get matches error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get matches' }
        });
    }
});
router.post('/request', auth_1.authenticate, auth_1.requireCompleteProfile, async (req, res) => {
    try {
        const user = req.user;
        const { mentorId, title, description, goals, duration, preferredCommunication } = req.body;
        if (!mentorId || !title) {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentor ID and title are required' }
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(mentorId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentor ID' }
            });
        }
        if (user.role !== 'mentee' && user.role !== 'both') {
            return res.status(403).json({
                success: false,
                error: { message: 'Only mentees can request mentorship' }
            });
        }
        const mentor = await User_1.User.findById(mentorId);
        if (!mentor || !mentor.isActive || !mentor.profileCompleted) {
            return res.status(404).json({
                success: false,
                error: { message: 'Mentor not found or inactive' }
            });
        }
        if (mentor.role !== 'mentor' && mentor.role !== 'both') {
            return res.status(400).json({
                success: false,
                error: { message: 'User is not available as a mentor' }
            });
        }
        if (!mentor.hasMentorCapacity()) {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentor has reached maximum capacity' }
            });
        }
        const existingMentorship = await Mentorship_1.Mentorship.findOne({
            mentor: mentorId,
            mentee: user._id,
            status: { $in: ['pending', 'active'] }
        });
        if (existingMentorship) {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentorship request already exists or is active' }
            });
        }
        const mentorship = new Mentorship_1.Mentorship({
            mentor: mentorId,
            mentee: user._id,
            title,
            description,
            goals: goals || [],
            duration,
            preferredCommunication: preferredCommunication || ['chat'],
            status: 'pending'
        });
        await mentorship.save();
        await mentorship.populate([
            { path: 'mentor', select: 'username displayName avatar bio' },
            { path: 'mentee', select: 'username displayName avatar bio' }
        ]);
        user.points += 25;
        await user.save();
        res.status(201).json({
            success: true,
            data: { mentorship },
            message: 'Mentorship request sent successfully'
        });
    }
    catch (error) {
        console.error('Request mentorship error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to request mentorship' }
        });
    }
});
router.post('/:id/accept', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { id } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentorship ID' }
            });
        }
        const mentorship = await Mentorship_1.Mentorship.findById(id).populate(['mentor', 'mentee']);
        if (!mentorship) {
            return res.status(404).json({
                success: false,
                error: { message: 'Mentorship request not found' }
            });
        }
        if (mentorship.mentor._id.toString() !== user._id.toString()) {
            return res.status(403).json({
                success: false,
                error: { message: 'Only the mentor can accept this request' }
            });
        }
        if (mentorship.status !== 'pending') {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentorship request is not pending' }
            });
        }
        if (!user.hasMentorCapacity()) {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentor capacity reached' }
            });
        }
        mentorship.status = 'active';
        mentorship.acceptedAt = new Date();
        await mentorship.save();
        if (user.mentorProfile) {
            user.mentorProfile.currentMenteeCount += 1;
        }
        user.points += 50;
        user.connectionsCount += 1;
        await user.save();
        const mentee = await User_1.User.findById(mentorship.mentee._id);
        if (mentee) {
            mentee.connectionsCount += 1;
            mentee.points += 50;
            if (!mentee.achievements.some(a => a.badgeId === 'connector')) {
                mentee.achievements.push({
                    badgeId: 'connector',
                    earnedAt: new Date(),
                    title: 'Connector',
                    description: 'Made your first connection'
                });
                mentee.points += 25;
            }
            await mentee.save();
        }
        res.json({
            success: true,
            data: { mentorship },
            message: 'Mentorship request accepted successfully'
        });
    }
    catch (error) {
        console.error('Accept mentorship error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to accept mentorship' }
        });
    }
});
router.post('/:id/decline', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { id } = req.params;
        const { reason } = req.body;
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentorship ID' }
            });
        }
        const mentorship = await Mentorship_1.Mentorship.findById(id);
        if (!mentorship) {
            return res.status(404).json({
                success: false,
                error: { message: 'Mentorship request not found' }
            });
        }
        if (mentorship.mentor.toString() !== user._id.toString()) {
            return res.status(403).json({
                success: false,
                error: { message: 'Only the mentor can decline this request' }
            });
        }
        if (mentorship.status !== 'pending') {
            return res.status(400).json({
                success: false,
                error: { message: 'Mentorship request is not pending' }
            });
        }
        mentorship.status = 'declined';
        if (reason) {
            mentorship.description = `Declined: ${reason}`;
        }
        await mentorship.save();
        res.json({
            success: true,
            data: { mentorship },
            message: 'Mentorship request declined'
        });
    }
    catch (error) {
        console.error('Decline mentorship error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to decline mentorship' }
        });
    }
});
router.get('/active', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { status = 'active' } = req.query;
        const mentorships = await Mentorship_1.Mentorship.find({
            $or: [
                { mentor: user._id },
                { mentee: user._id }
            ],
            status: status || 'active'
        })
            .populate('mentor', 'username displayName avatar bio location mentorProfile')
            .populate('mentee', 'username displayName avatar bio location menteeProfile')
            .sort({ updatedAt: -1 });
        res.json({
            success: true,
            data: {
                mentorships,
                total: mentorships.length
            }
        });
    }
    catch (error) {
        console.error('Get active mentorships error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get mentorships' }
        });
    }
});
router.get('/requests', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { type = 'received' } = req.query;
        const query = {
            status: 'pending'
        };
        if (type === 'received') {
            query.mentor = user._id;
        }
        else {
            query.mentee = user._id;
        }
        const requests = await Mentorship_1.Mentorship.find(query)
            .populate('mentor', 'username displayName avatar bio mentorProfile')
            .populate('mentee', 'username displayName avatar bio menteeProfile')
            .sort({ createdAt: -1 });
        res.json({
            success: true,
            data: {
                requests,
                total: requests.length,
                type
            }
        });
    }
    catch (error) {
        console.error('Get mentorship requests error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get mentorship requests' }
        });
    }
});
router.get('/:id', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { id } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentorship ID' }
            });
        }
        const mentorship = await Mentorship_1.Mentorship.findById(id)
            .populate('mentor', 'username displayName avatar bio mentorProfile achievements')
            .populate('mentee', 'username displayName avatar bio menteeProfile achievements');
        if (!mentorship) {
            return res.status(404).json({
                success: false,
                error: { message: 'Mentorship not found' }
            });
        }
        if (!mentorship.isParticipant(user._id.toString())) {
            return res.status(403).json({
                success: false,
                error: { message: 'Access denied' }
            });
        }
        res.json({
            success: true,
            data: { mentorship }
        });
    }
    catch (error) {
        console.error('Get mentorship details error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get mentorship details' }
        });
    }
});
router.post('/:id/feedback', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const { id } = req.params;
        const { rating, comment } = req.body;
        if (!rating || !comment || rating < 1 || rating > 5) {
            return res.status(400).json({
                success: false,
                error: { message: 'Rating (1-5) and comment are required' }
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(id)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid mentorship ID' }
            });
        }
        const mentorship = await Mentorship_1.Mentorship.findById(id);
        if (!mentorship) {
            return res.status(404).json({
                success: false,
                error: { message: 'Mentorship not found' }
            });
        }
        if (!mentorship.isParticipant(user._id.toString())) {
            return res.status(403).json({
                success: false,
                error: { message: 'Only mentorship participants can leave feedback' }
            });
        }
        const from = mentorship.mentor.toString() === user._id.toString() ? 'mentor' : 'mentee';
        const existingFeedback = mentorship.feedback.find(f => f.from === from);
        if (existingFeedback) {
            return res.status(400).json({
                success: false,
                error: { message: 'Feedback already provided' }
            });
        }
        mentorship.feedback.push({
            from,
            rating,
            comment,
            createdAt: new Date()
        });
        await mentorship.save();
        user.points += 25;
        await user.save();
        if (rating >= 4) {
            const otherParticipantId = mentorship.getOtherParticipant(user._id.toString());
            if (otherParticipantId) {
                const otherUser = await User_1.User.findById(otherParticipantId);
                if (otherUser) {
                    otherUser.points += rating === 5 ? 100 : 50;
                    if (rating === 5 && !otherUser.achievements.some(a => a.badgeId === 'helpful')) {
                        otherUser.achievements.push({
                            badgeId: 'helpful',
                            earnedAt: new Date(),
                            title: 'Helpful',
                            description: 'Received a 5-star rating'
                        });
                        otherUser.points += 50;
                    }
                    await otherUser.save();
                }
            }
        }
        res.json({
            success: true,
            data: { mentorship },
            message: 'Feedback added successfully'
        });
    }
    catch (error) {
        console.error('Add feedback error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to add feedback' }
        });
    }
});
exports.default = router;
//# sourceMappingURL=mentorships.js.map