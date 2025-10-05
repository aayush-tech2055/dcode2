import { IUser } from '@/models/User';
export interface MatchScore {
    userId: string;
    score: number;
    breakdown: {
        languageMatch: number;
        skillLevelMatch: number;
        timeZoneMatch: number;
        availabilityMatch: number;
        interestMatch: number;
        communicationMatch: number;
    };
    reasons: string[];
}
export declare function calculateLanguageMatch(mentee: IUser, mentor: IUser): number;
export declare function calculateSkillLevelMatch(mentee: IUser, mentor: IUser): number;
export declare function calculateTimeZoneMatch(mentee: IUser, mentor: IUser): number;
export declare function calculateAvailabilityMatch(mentee: IUser, mentor: IUser): number;
export declare function calculateInterestMatch(mentee: IUser, mentor: IUser): number;
export declare function calculateCommunicationMatch(mentee: IUser, mentor: IUser): number;
export declare function calculateMatchScore(mentee: IUser, mentor: IUser): MatchScore;
export declare function findBestMatches(mentee: IUser, potentialMentors: IUser[], limit?: number): MatchScore[];
export declare function findCompatibleMentees(mentor: IUser, potentialMentees: IUser[], limit?: number): MatchScore[];
export declare function performBatchMatching(users: IUser[], type?: 'mentee-to-mentor' | 'mentor-to-mentee'): {
    [userId: string]: MatchScore[];
};
//# sourceMappingURL=matching.d.ts.map