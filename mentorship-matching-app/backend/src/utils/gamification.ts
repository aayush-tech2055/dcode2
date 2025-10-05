import { IUser } from '@/models/User';
import { IMentorship } from '@/models/Mentorship';
import { IMessage } from '@/models/Message';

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

// Define available badges
export const BADGES: { [key: string]: Badge } = {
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

// Calculate user level based on points
export function calculateLevel(points: number): number {
  return Math.floor(Math.sqrt(points / 100)) + 1;
}

// Calculate points needed for next level
export function calculateNextLevelPoints(currentLevel: number): number {
  return Math.pow(currentLevel, 2) * 100;
}

// Award badges to user
export async function awardBadges(user: IUser, badgeIds: string[]): Promise<void> {
  for (const badgeId of badgeIds) {
    const badge = BADGES[badgeId];
    if (!badge) continue;

    if (user.achievements.some(a => a.badgeId === badgeId)) continue;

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
