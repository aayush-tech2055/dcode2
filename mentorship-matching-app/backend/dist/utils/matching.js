"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateLanguageMatch = calculateLanguageMatch;
exports.calculateSkillLevelMatch = calculateSkillLevelMatch;
exports.calculateTimeZoneMatch = calculateTimeZoneMatch;
exports.calculateAvailabilityMatch = calculateAvailabilityMatch;
exports.calculateInterestMatch = calculateInterestMatch;
exports.calculateCommunicationMatch = calculateCommunicationMatch;
exports.calculateMatchScore = calculateMatchScore;
exports.findBestMatches = findBestMatches;
exports.findCompatibleMentees = findCompatibleMentees;
exports.performBatchMatching = performBatchMatching;
const WEIGHTS = {
    languageMatch: 0.3,
    skillLevelMatch: 0.2,
    timeZoneMatch: 0.2,
    availabilityMatch: 0.15,
    interestMatch: 0.1,
    communicationMatch: 0.05
};
function calculateLanguageMatch(mentee, mentor) {
    const menteeLanguages = mentee.menteeProfile?.programmingLanguages || [];
    const mentorLanguages = mentor.mentorProfile?.programmingLanguages || [];
    if (menteeLanguages.length === 0 || mentorLanguages.length === 0) {
        return 0;
    }
    const commonLanguages = menteeLanguages.filter(lang => mentorLanguages.includes(lang));
    const overlapScore = commonLanguages.length / Math.max(menteeLanguages.length, mentorLanguages.length);
    const primaryBonus = commonLanguages.length > 0 ? 0.2 : 0;
    return Math.min(1, overlapScore + primaryBonus);
}
function calculateSkillLevelMatch(mentee, mentor) {
    const menteeLevel = mentee.menteeProfile?.skillLevel;
    const mentorPreferences = mentor.mentorProfile?.preferredMenteeLevel || [];
    const mentorExperience = mentor.mentorProfile?.yearsOfExperience || 0;
    if (!menteeLevel || mentorPreferences.length === 0) {
        return 0.5;
    }
    if (mentorPreferences.includes(menteeLevel)) {
        return 1;
    }
    const levelScores = {
        'beginner': 0,
        'intermediate': 0.5,
        'advanced': 1
    };
    const menteeScore = levelScores[menteeLevel] || 0;
    const experienceScore = Math.min(1, mentorExperience / 5);
    const gap = Math.abs(experienceScore - menteeScore);
    return Math.max(0, 1 - gap);
}
function calculateTimeZoneMatch(mentee, mentor) {
    const menteeTimezone = mentee.timezone || 'UTC';
    const mentorTimezone = mentor.timezone || 'UTC';
    if (menteeTimezone === mentorTimezone) {
        return 1;
    }
    const getTimezoneOffset = (tz) => {
        const offsetMap = {
            'UTC': 0,
            'GMT': 0,
            'EST': -5, 'PST': -8, 'MST': -7, 'CST': -6,
            'CET': 1, 'EET': 2, 'JST': 9, 'IST': 5.5,
            'AEST': 10, 'NZST': 12
        };
        const tzKey = tz.split('/').pop()?.toUpperCase() || 'UTC';
        return offsetMap[tzKey] || 0;
    };
    const menteeOffset = getTimezoneOffset(menteeTimezone);
    const mentorOffset = getTimezoneOffset(mentorTimezone);
    const timeDiff = Math.abs(menteeOffset - mentorOffset);
    if (timeDiff <= 2)
        return 0.9;
    if (timeDiff <= 4)
        return 0.7;
    if (timeDiff <= 8)
        return 0.5;
    if (timeDiff <= 12)
        return 0.3;
    return 0.1;
}
function calculateAvailabilityMatch(mentee, mentor) {
    const menteeAvailability = mentee.menteeProfile?.availability;
    const mentorAvailability = mentor.mentorProfile?.availability;
    if (!menteeAvailability || !mentorAvailability) {
        return 0.5;
    }
    const menteeDays = menteeAvailability.daysOfWeek || [];
    const mentorDays = mentorAvailability.daysOfWeek || [];
    const commonDays = menteeDays.filter(day => mentorDays.includes(day));
    const dayScore = commonDays.length > 0 ? commonDays.length / Math.max(menteeDays.length, mentorDays.length) : 0;
    const menteeSlots = menteeAvailability.timeSlots || [];
    const mentorSlots = mentorAvailability.timeSlots || [];
    const commonSlots = menteeSlots.filter(slot => mentorSlots.includes(slot));
    const slotScore = commonSlots.length > 0 ? commonSlots.length / Math.max(menteeSlots.length, mentorSlots.length) : 0;
    const menteeHours = menteeAvailability.hoursPerWeek || 0;
    const mentorHours = mentorAvailability.hoursPerWeek || 0;
    const hoursScore = menteeHours > 0 && mentorHours > 0 ?
        Math.min(menteeHours, mentorHours) / Math.max(menteeHours, mentorHours) : 0.5;
    return (dayScore * 0.4) + (slotScore * 0.4) + (hoursScore * 0.2);
}
function calculateInterestMatch(mentee, mentor) {
    const menteeInterests = mentee.menteeProfile?.interests || [];
    const mentorExpertise = mentor.mentorProfile?.expertise || [];
    const mentorSpecializations = mentor.mentorProfile?.specializations || [];
    const allMentorSkills = [...mentorExpertise, ...mentorSpecializations];
    if (menteeInterests.length === 0 || allMentorSkills.length === 0) {
        return 0;
    }
    const commonInterests = menteeInterests.filter(interest => allMentorSkills.some(skill => skill.toLowerCase().includes(interest.toLowerCase()) ||
        interest.toLowerCase().includes(skill.toLowerCase())));
    return commonInterests.length / menteeInterests.length;
}
function calculateCommunicationMatch(mentee, mentor) {
    const menteePrefs = mentee.menteeProfile?.preferredCommunication || [];
    const mentorProfile = mentor.mentorProfile;
    if (menteePrefs.length === 0) {
        return 0.5;
    }
    if (menteePrefs.includes('chat')) {
        return 1;
    }
    else if (menteePrefs.includes('video')) {
        return 0.8;
    }
    else if (menteePrefs.includes('email')) {
        return 0.6;
    }
    return 0.5;
}
function calculateMatchScore(mentee, mentor) {
    const breakdown = {
        languageMatch: calculateLanguageMatch(mentee, mentor),
        skillLevelMatch: calculateSkillLevelMatch(mentee, mentor),
        timeZoneMatch: calculateTimeZoneMatch(mentee, mentor),
        availabilityMatch: calculateAvailabilityMatch(mentee, mentor),
        interestMatch: calculateInterestMatch(mentee, mentor),
        communicationMatch: calculateCommunicationMatch(mentee, mentor)
    };
    const score = Object.entries(breakdown).reduce((total, [key, value]) => {
        return total + (value * WEIGHTS[key]);
    }, 0);
    const reasons = [];
    if (breakdown.languageMatch > 0.7)
        reasons.push('Strong programming language overlap');
    if (breakdown.skillLevelMatch > 0.8)
        reasons.push('Perfect skill level match');
    if (breakdown.timeZoneMatch > 0.8)
        reasons.push('Compatible time zones');
    if (breakdown.availabilityMatch > 0.6)
        reasons.push('Good schedule alignment');
    if (breakdown.interestMatch > 0.5)
        reasons.push('Shared interests and expertise');
    if (score > 0.8)
        reasons.push('Exceptional overall compatibility');
    else if (score > 0.6)
        reasons.push('Strong overall compatibility');
    else if (score > 0.4)
        reasons.push('Good potential for mentorship');
    return {
        userId: mentor._id.toString(),
        score: Math.round(score * 100) / 100,
        breakdown,
        reasons
    };
}
function findBestMatches(mentee, potentialMentors, limit = 10) {
    const matches = potentialMentors
        .filter(mentor => mentor._id.toString() !== mentee._id.toString())
        .map(mentor => calculateMatchScore(mentee, mentor))
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    return matches;
}
function findCompatibleMentees(mentor, potentialMentees, limit = 10) {
    const matches = potentialMentees
        .filter(mentee => mentee._id.toString() !== mentor._id.toString())
        .map(mentee => {
        const matchScore = calculateMatchScore(mentee, mentor);
        return {
            ...matchScore,
            userId: mentee._id.toString()
        };
    })
        .sort((a, b) => b.score - a.score)
        .slice(0, limit);
    return matches;
}
function performBatchMatching(users, type = 'mentee-to-mentor') {
    const results = {};
    if (type === 'mentee-to-mentor') {
        const mentees = users.filter(u => u.role === 'mentee' || u.role === 'both');
        const mentors = users.filter(u => u.role === 'mentor' || u.role === 'both');
        mentees.forEach(mentee => {
            results[mentee._id.toString()] = findBestMatches(mentee, mentors, 5);
        });
    }
    else {
        const mentors = users.filter(u => u.role === 'mentor' || u.role === 'both');
        const mentees = users.filter(u => u.role === 'mentee' || u.role === 'both');
        mentors.forEach(mentor => {
            results[mentor._id.toString()] = findCompatibleMentees(mentor, mentees, 5);
        });
    }
    return results;
}
//# sourceMappingURL=matching.js.map