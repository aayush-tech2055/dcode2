"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.BADGES = void 0;
exports.calculateLevel = calculateLevel;
exports.calculateNextLevelPoints = calculateNextLevelPoints;
exports.awardBadges = awardBadges;
exports.BADGES = {
    'first-steps': {
        id: 'first-steps',
        title: 'First Steps',
        description: 'Completed your profile setup',
        icon: '🚀',
        category: 'progress',
        rarity: 'common',
        points: 100,
        requirements: [
            { type: 'profile_completed', value: 1, description: 'Complete your profile' }
        ]
    },
    'connector': {
        id: 'connector',
        title: 'Connector',
        description: 'Made your first mentorship connection',
        icon: '🤝',
        category: 'social',
        rarity: 'common',
        points: 150,
        requirements: [
            { type: 'connections_count', value: 1, description: 'Make your first connection' }
        ]
    },
    'helpful': {
        id: 'helpful',
        title: 'Helpful',
        description: 'Received a 5-star rating',
        icon: '⭐',
        category: 'achievement',
        rarity: 'rare',
        points: 250,
        requirements: [
            { type: 'five_star_rating', value: 1, description: 'Receive a 5-star rating' }
        ]
    }
};
function calculateLevel(points) {
    return Math.floor(Math.sqrt(points / 100)) + 1;
}
function calculateNextLevelPoints(currentLevel) {
    return Math.pow(currentLevel, 2) * 100;
}
async function awardBadges(user, badgeIds) {
    for (const badgeId of badgeIds) {
        const badge = exports.BADGES[badgeId];
        if (!badge)
            continue;
        if (user.achievements.some(a => a.badgeId === badgeId))
            continue;
        user.achievements.push({
            badgeId,
            earnedAt: new Date(),
            title: badge.title,
            description: badge.description
        });
        user.points += badge.points;
    }
    user.level = calculateLevel(user.points);
    await user.save();
}
//# sourceMappingURL=gamification.js.map