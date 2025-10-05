"use strict";
var __importDefault = (this && this.__importDefault) || function (mod) {
    return (mod && mod.__esModule) ? mod : { "default": mod };
};
Object.defineProperty(exports, "__esModule", { value: true });
const express_1 = require("express");
const auth_1 = require("@/middleware/auth");
const User_1 = require("@/models/User");
const Mentorship_1 = require("@/models/Mentorship");
const Message_1 = require("@/models/Message");
const gamification_1 = require("@/utils/gamification");
const mongoose_1 = __importDefault(require("mongoose"));
const router = (0, express_1.Router)();
router.get('/badges', async (req, res) => {
    try {
        const badgeList = Object.values(gamification_1.BADGES).map(badge => ({
            ...badge,
            requirements: badge.requirements
        }));
        res.json({
            success: true,
            data: {
                badges: badgeList,
                total: badgeList.length
            }
        });
    }
    catch (error) {
        console.error('Get badges error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get badges' }
        });
    }
});
router.get('/progress', auth_1.authenticate, async (req, res) => {
    try {
        const user = req.user;
        const mentorshipsAsMontor = await Mentorship_1.Mentorship.countDocuments({
            mentor: user._id,
            status: 'completed'
        });
        const mentorshipsAsMentee = await Mentorship_1.Mentorship.countDocuments({
            mentee: user._id,
            status: 'completed'
        });
        const totalMentorships = mentorshipsAsMontor + mentorshipsAsMentee;
        const messagesSent = await Message_1.Message.countDocuments({
            sender: user._id
        });
        const mentorshipsFeedback = await Mentorship_1.Mentorship.aggregate([
            { $match: { mentor: user._id, 'feedback.0': { $exists: true } } },
            { $unwind: '$feedback' },
            { $match: { 'feedback.from': 'mentee' } },
            { $group: { _id: null, avgRating: { $avg: '$feedback.rating' }, count: { $sum: 1 } } }
        ]);
        const averageRating = mentorshipsFeedback.length > 0 ? mentorshipsFeedback[0].avgRating : 0;
        const feedbackCount = mentorshipsFeedback.length > 0 ? mentorshipsFeedback[0].count : 0;
        const daysActive = Math.floor((Date.now() - user.createdAt.getTime()) / (1000 * 60 * 60 * 24));
        const currentLevel = (0, gamification_1.calculateLevel)(user.points);
        const nextLevelPoints = (0, gamification_1.calculateNextLevelPoints)(currentLevel);
        const currentLevelMinPoints = Math.pow(currentLevel - 1, 2) * 100;
        const progressToNext = Math.round(((user.points - currentLevelMinPoints) / (nextLevelPoints - currentLevelMinPoints)) * 100);
        res.json({
            success: true,
            data: {
                user: {
                    level: currentLevel,
                    points: user.points,
                    nextLevelPoints,
                    progressToNext: Math.min(100, progressToNext),
                    achievements: user.achievements,
                    profileViews: user.profileViews,
                    connectionsCount: user.connectionsCount
                },
                stats: {
                    mentorshipsCompleted: totalMentorships,
                    mentorshipsAsMentor: mentorshipsAsMontor,
                    mentorshipsAsMentee: mentorshipsAsMentee,
                    messagesSent,
                    averageRating: Math.round(averageRating * 10) / 10,
                    feedbackCount,
                    daysActive,
                    profileViews: user.profileViews,
                    connectionsCount: user.connectionsCount
                },
                availableBadges: Object.values(gamification_1.BADGES).filter(badge => !user.achievements.some(a => a.badgeId === badge.id))
            }
        });
    }
    catch (error) {
        console.error('Get progress error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get progress data' }
        });
    }
});
router.get('/leaderboard', async (req, res) => {
    try {
        const { type = 'points', limit = 10 } = req.query;
        const limitNum = Math.min(parseInt(limit) || 10, 100);
        let sortField;
        let aggregationPipeline = [];
        switch (type) {
            case 'points':
                sortField = 'points';
                break;
            case 'level':
                sortField = 'level';
                break;
            case 'connections':
                sortField = 'connectionsCount';
                break;
            case 'achievements':
                sortField = 'achievementCount';
                aggregationPipeline = [
                    { $match: { isActive: true, profileCompleted: true } },
                    { $addFields: { achievementCount: { $size: '$achievements' } } },
                    { $sort: { achievementCount: -1, points: -1 } }
                ];
                break;
            case 'mentorships':
                const mentorshipCounts = await Mentorship_1.Mentorship.aggregate([
                    { $match: { status: 'completed' } },
                    { $group: {
                            _id: '$mentor',
                            mentorshipCount: { $sum: 1 }
                        } },
                    { $sort: { mentorshipCount: -1 } },
                    { $limit: limitNum }
                ]);
                const mentorIds = mentorshipCounts.map(m => m._id);
                const mentors = await User_1.User.find({
                    _id: { $in: mentorIds },
                    isActive: true,
                    profileCompleted: true
                })
                    .select('username displayName avatar points level connectionsCount achievements');
                const leaderboardWithMentorships = mentorshipCounts.map((count, index) => {
                    const mentor = mentors.find(m => m._id.toString() === count._id.toString());
                    return {
                        rank: index + 1,
                        user: mentor ? {
                            _id: mentor._id,
                            username: mentor.username,
                            displayName: mentor.displayName,
                            avatar: mentor.avatar,
                            level: mentor.level,
                            points: mentor.points,
                            connectionsCount: mentor.connectionsCount,
                            badgeCount: mentor.achievements.length
                        } : null,
                        value: count.mentorshipCount
                    };
                }).filter(item => item.user !== null);
                return res.json({
                    success: true,
                    data: {
                        leaderboard: leaderboardWithMentorships,
                        type,
                        total: leaderboardWithMentorships.length
                    }
                });
            default:
                sortField = 'points';
        }
        if (aggregationPipeline.length === 0) {
            aggregationPipeline = [
                { $match: { isActive: true, profileCompleted: true } },
                { $sort: { [sortField]: -1, level: -1 } },
                { $limit: limitNum }
            ];
        }
        else {
            aggregationPipeline.push({ $limit: limitNum });
        }
        const users = await User_1.User.aggregate([
            ...aggregationPipeline,
            {
                $project: {
                    username: 1,
                    displayName: 1,
                    avatar: 1,
                    points: 1,
                    level: 1,
                    connectionsCount: 1,
                    achievements: 1,
                    achievementCount: type === 'achievements' ? { $size: '$achievements' } : '$achievementCount'
                }
            }
        ]);
        const leaderboard = users.map((user, index) => ({
            rank: index + 1,
            user: {
                _id: user._id,
                username: user.username,
                displayName: user.displayName,
                avatar: user.avatar,
                level: user.level,
                points: user.points,
                connectionsCount: user.connectionsCount,
                badgeCount: user.achievements?.length || 0
            },
            value: type === 'achievements' ? user.achievementCount : user[sortField]
        }));
        res.json({
            success: true,
            data: {
                leaderboard,
                type,
                total: leaderboard.length
            }
        });
    }
    catch (error) {
        console.error('Get leaderboard error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get leaderboard' }
        });
    }
});
router.post('/award-badge', auth_1.authenticate, async (req, res) => {
    try {
        const { userId, badgeId } = req.body;
        if (!userId || !badgeId) {
            return res.status(400).json({
                success: false,
                error: { message: 'User ID and badge ID are required' }
            });
        }
        if (!mongoose_1.default.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid user ID' }
            });
        }
        if (!gamification_1.BADGES[badgeId]) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid badge ID' }
            });
        }
        const targetUser = await User_1.User.findById(userId);
        if (!targetUser) {
            return res.status(404).json({
                success: false,
                error: { message: 'User not found' }
            });
        }
        if (targetUser.achievements.some(a => a.badgeId === badgeId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'User already has this badge' }
            });
        }
        await (0, gamification_1.awardBadges)(targetUser, [badgeId]);
        res.json({
            success: true,
            data: {
                user: {
                    _id: targetUser._id,
                    username: targetUser.username,
                    displayName: targetUser.displayName,
                    level: targetUser.level,
                    points: targetUser.points,
                    achievements: targetUser.achievements
                },
                badge: gamification_1.BADGES[badgeId]
            },
            message: 'Badge awarded successfully'
        });
    }
    catch (error) {
        console.error('Award badge error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to award badge' }
        });
    }
});
router.get('/user/:userId', async (req, res) => {
    try {
        const { userId } = req.params;
        if (!mongoose_1.default.Types.ObjectId.isValid(userId)) {
            return res.status(400).json({
                success: false,
                error: { message: 'Invalid user ID' }
            });
        }
        const user = await User_1.User.findById(userId)
            .select('username displayName avatar points level achievements connectionsCount profileViews createdAt');
        if (!user) {
            return res.status(404).json({
                success: false,
                error: { message: 'User not found' }
            });
        }
        const mentorshipsCompleted = await Mentorship_1.Mentorship.countDocuments({
            $or: [{ mentor: userId }, { mentee: userId }],
            status: 'completed'
        });
        const currentLevel = (0, gamification_1.calculateLevel)(user.points);
        const nextLevelPoints = (0, gamification_1.calculateNextLevelPoints)(currentLevel);
        const currentLevelMinPoints = Math.pow(currentLevel - 1, 2) * 100;
        const progressToNext = Math.round(((user.points - currentLevelMinPoints) / (nextLevelPoints - currentLevelMinPoints)) * 100);
        res.json({
            success: true,
            data: {
                user: {
                    _id: user._id,
                    username: user.username,
                    displayName: user.displayName,
                    avatar: user.avatar,
                    level: currentLevel,
                    points: user.points,
                    nextLevelPoints,
                    progressToNext: Math.min(100, progressToNext),
                    achievements: user.achievements,
                    connectionsCount: user.connectionsCount,
                    profileViews: user.profileViews,
                    joinedAt: user.createdAt
                },
                publicStats: {
                    mentorshipsCompleted,
                    badgeCount: user.achievements.length,
                    connectionsCount: user.connectionsCount
                }
            }
        });
    }
    catch (error) {
        console.error('Get user gamification error:', error);
        res.status(500).json({
            success: false,
            error: { message: 'Failed to get user data' }
        });
    }
});
exports.default = router;
//# sourceMappingURL=gamification.js.map