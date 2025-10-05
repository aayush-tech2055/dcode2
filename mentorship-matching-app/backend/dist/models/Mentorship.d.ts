import mongoose, { Document } from 'mongoose';
export interface IMentorship extends Document {
    _id: mongoose.Types.ObjectId;
    mentor: mongoose.Types.ObjectId;
    mentee: mongoose.Types.ObjectId;
    status: 'pending' | 'active' | 'completed' | 'cancelled' | 'declined';
    requestedAt: Date;
    acceptedAt?: Date;
    completedAt?: Date;
    title: string;
    description?: string;
    goals: string[];
    duration?: number;
    preferredCommunication: ('chat' | 'video' | 'email')[];
    scheduledSessions: {
        date: Date;
        duration: number;
        type: 'chat' | 'video' | 'in-person';
        notes?: string;
        completed: boolean;
    }[];
    milestones: {
        title: string;
        description: string;
        completed: boolean;
        completedAt?: Date;
    }[];
    feedback: {
        from: 'mentor' | 'mentee';
        rating: number;
        comment: string;
        createdAt: Date;
    }[];
    totalSessions: number;
    totalDuration: number;
    createdAt: Date;
    updatedAt: Date;
    canModify(): boolean;
    isParticipant(userId: string): boolean;
    getOtherParticipant(userId: string): mongoose.Types.ObjectId | null;
}
export declare const Mentorship: mongoose.Model<IMentorship, {}, {}, {}, mongoose.Document<unknown, {}, IMentorship, {}, {}> & IMentorship & Required<{
    _id: mongoose.Types.ObjectId;
}> & {
    __v: number;
}, any>;
export default Mentorship;
//# sourceMappingURL=Mentorship.d.ts.map