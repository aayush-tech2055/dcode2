import { IUser } from '@/models/User';
export interface Badge {
    id: string;
    title: string;
    description: string;
    icon: string;
    category: 'progress' | 'social' | 'achievement' | 'special';
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    points: number;
    requirements: {
        type: string;
        value: number;
        description: string;
    }[];
}
export interface UserProgress {
    level: number;
    points: number;
    nextLevelPoints: number;
    progressToNext: number;
    achievements: string[];
    badges: string[];
    stats: {
        mentorshipsCompleted: number;
        messagesExchanged: number;
        profileViews: number;
        connectionsCount: number;
        averageRating: number;
        totalFeedback: number;
        daysActive: number;
    };
}
export declare const BADGES: {
    [key: string]: Badge;
};
export declare function calculateLevel(points: number): number;
export declare function calculateNextLevelPoints(currentLevel: number): number;
export declare function awardBadges(user: IUser, badgeIds: string[]): Promise<void>;
//# sourceMappingURL=gamification.d.ts.map