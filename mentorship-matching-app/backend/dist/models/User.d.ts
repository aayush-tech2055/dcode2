import mongoose, { Document } from 'mongoose';
export interface IUser extends Document {
    _id: mongoose.Types.ObjectId;
    email: string;
    username: string;
    displayName: string;
    avatar?: string;
    bio?: string;
    location?: string;
    timezone: string;
    githubId?: string;
    googleId?: string;
    role: 'mentee' | 'mentor' | 'both';
    isActive: boolean;
    isVerified: boolean;
    profileCompleted: boolean;
    onboardingCompleted: boolean;
    menteeProfile?: {
        skillLevel: 'beginner' | 'intermediate' | 'advanced';
        interests: string[];
        programmingLanguages: string[];
        goals: string[];
        preferredCommunication: ('chat' | 'video' | 'email')[];
        availability: {
            daysOfWeek: string[];
            timeSlots: string[];
            hoursPerWeek: number;
        };
        learningStyle: 'visual' | 'auditory' | 'kinesthetic' | 'reading-writing';
    };
    mentorProfile?: {
        expertise: string[];
        programmingLanguages: string[];
        yearsOfExperience: number;
        specializations: string[];
        maxMentees: number;
        currentMenteeCount: number;
        preferredMenteeLevel: ('beginner' | 'intermediate' | 'advanced')[];
        availability: {
            daysOfWeek: string[];
            timeSlots: string[];
            hoursPerWeek: number;
        };
        mentorshipStyle: string;
        openSourceContributions: {
            repositories: string[];
            totalContributions: number;
            languages: string[];
        };
    };
    achievements: {
        badgeId: string;
        earnedAt: Date;
        title: string;
        description: string;
    }[];
    points: number;
    level: number;
    profileViews: number;
    connectionsCount: number;
    lastActive: Date;
    createdAt: Date;
    updatedAt: Date;
    canMentor(): boolean;
    canBeMentee(): boolean;
    hasMentorCapacity(): boolean;
}
export declare const User: mongoose.Model<IUser, {}, {}, {}, mongoose.Document<unknown, {}, IUser, {}, {}> & IUser & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
export default User;
//# sourceMappingURL=User.d.ts.map