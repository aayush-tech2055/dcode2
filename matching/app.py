from flask import Flask, request, jsonify
from flask_cors import CORS
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.metrics.pairwise import cosine_similarity
from sklearn.cluster import KMeans
import pandas as pd
import json
import os
from datetime import datetime
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

class MentorshipMatcher:
    def __init__(self):
        self.vectorizer = TfidfVectorizer(
            max_features=1000,
            stop_words='english',
            ngram_range=(1, 2)
        )
        self.user_profiles = {}
        self.skill_weights = {
            'programming': 0.3,
            'web-development': 0.25,
            'data-science': 0.2,
            'mobile-development': 0.15,
            'devops': 0.1
        }
        
    def calculate_skill_compatibility(self, mentee_skills, mentor_skills):
        """Calculate skill-based compatibility score"""
        if not mentee_skills or not mentor_skills:
            return 0.0
            
        mentee_skill_names = [skill.get('name', '') for skill in mentee_skills]
        mentor_skill_names = [skill.get('name', '') for skill in mentor_skills]
        
        # Exact matches
        exact_matches = set(mentee_skill_names) & set(mentor_skill_names)
        exact_score = len(exact_matches) / max(len(mentee_skill_names), 1)
        
        # Skill level compatibility
        level_score = 0
        for mentee_skill in mentee_skills:
            for mentor_skill in mentor_skills:
                if mentee_skill.get('name') == mentor_skill.get('name'):
                    mentee_level = mentee_skill.get('level', 'beginner')
                    mentor_level = mentor_skill.get('level', 'beginner')
                    
                    level_scores = {
                        'beginner': 1, 'intermediate': 2, 
                        'advanced': 3, 'expert': 4
                    }
                    
                    mentee_val = level_scores.get(mentee_level, 1)
                    mentor_val = level_scores.get(mentor_level, 1)
                    
                    # Mentor should be at least one level above mentee
                    if mentor_val >= mentee_val:
                        level_score += min(mentor_val - mentee_val + 1, 3) / 3
                    else:
                        level_score += 0.2  # Some compatibility even if mentor is lower level
        
        level_score = level_score / max(len(exact_matches), 1) if exact_matches else 0
        
        return (exact_score * 0.7 + level_score * 0.3)
    
    def calculate_interest_compatibility(self, mentee_interests, mentor_interests):
        """Calculate interest-based compatibility score"""
        if not mentee_interests or not mentor_interests:
            return 0.0
            
        mentee_set = set(mentee_interests)
        mentor_set = set(mentor_interests)
        
        intersection = mentee_set & mentor_set
        union = mentee_set | mentor_set
        
        if not union:
            return 0.0
            
        return len(intersection) / len(union)
    
    def calculate_experience_score(self, mentor_experience):
        """Calculate experience score for mentor"""
        experience_scores = {
            '0-1': 1,
            '1-3': 2,
            '3-5': 3,
            '5-10': 4,
            '10+': 5
        }
        return experience_scores.get(mentor_experience, 1) / 5
    
    def calculate_availability_score(self, mentee_availability, mentor_availability):
        """Calculate availability compatibility score"""
        if not mentee_availability or not mentor_availability:
            return 0.5  # Neutral score if no availability data
            
        mentee_slots = set()
        mentor_slots = set()
        
        # Extract time slots
        for slot in mentee_availability.get('timeSlots', []):
            mentee_slots.add((slot.get('day'), slot.get('startTime'), slot.get('endTime')))
            
        for slot in mentor_availability.get('timeSlots', []):
            mentor_slots.add((slot.get('day'), slot.get('startTime'), slot.get('endTime')))
        
        if not mentee_slots or not mentor_slots:
            return 0.5
            
        overlap = len(mentee_slots & mentor_slots)
        total = len(mentee_slots | mentor_slots)
        
        return overlap / total if total > 0 else 0.5
    
    def calculate_rating_score(self, mentor_rating):
        """Calculate rating-based score"""
        if not mentor_rating:
            return 0.5
        return mentor_rating.get('average', 0) / 5
    
    def calculate_mentorship_capacity_score(self, mentor_current_mentees, mentor_max_mentees):
        """Calculate capacity score for mentor"""
        if mentor_max_mentees <= 0:
            return 0
        return max(0, (mentor_max_mentees - mentor_current_mentees) / mentor_max_mentees)
    
    def calculate_compatibility_score(self, mentee_profile, mentor_profile):
        """Calculate overall compatibility score between mentee and mentor"""
        scores = {}
        
        # Skill compatibility (30% weight)
        mentee_skills = mentee_profile.get('skills', [])
        mentor_skills = mentor_profile.get('skills', [])
        scores['skill'] = self.calculate_skill_compatibility(mentee_skills, mentor_skills)
        
        # Interest compatibility (25% weight)
        mentee_interests = mentee_profile.get('interests', [])
        mentor_interests = mentor_profile.get('interests', [])
        scores['interest'] = self.calculate_interest_compatibility(mentee_interests, mentor_interests)
        
        # Experience score (20% weight)
        mentor_experience = mentor_profile.get('mentorshipPreferences', {}).get('mentorProfile', {}).get('experience', '0-1')
        scores['experience'] = self.calculate_experience_score(mentor_experience)
        
        # Availability compatibility (15% weight)
        mentee_availability = mentee_profile.get('mentorshipPreferences', {}).get('availability', {})
        mentor_availability = mentor_profile.get('mentorshipPreferences', {}).get('availability', {})
        scores['availability'] = self.calculate_availability_score(mentee_availability, mentor_availability)
        
        # Rating score (10% weight)
        mentor_stats = mentor_profile.get('stats', {})
        mentor_rating = mentor_stats.get('rating', {})
        scores['rating'] = self.calculate_rating_score(mentor_rating)
        
        # Calculate weighted average
        weights = {
            'skill': 0.30,
            'interest': 0.25,
            'experience': 0.20,
            'availability': 0.15,
            'rating': 0.10
        }
        
        total_score = sum(scores[key] * weights[key] for key in weights)
        
        return {
            'total_score': total_score,
            'breakdown': scores,
            'weights': weights
        }
    
    def find_mentors_for_mentee(self, mentee_profile, mentor_profiles, limit=10):
        """Find best mentors for a mentee"""
        mentee_id = mentee_profile.get('_id')
        matches = []
        
        for mentor_profile in mentor_profiles:
            mentor_id = mentor_profile.get('_id')
            
            # Skip if same user
            if mentor_id == mentee_id:
                continue
                
            # Calculate compatibility
            compatibility = self.calculate_compatibility_score(mentee_profile, mentor_profile)
            
            # Generate match reasons
            reasons = self.generate_match_reasons(mentee_profile, mentor_profile, compatibility['breakdown'])
            
            matches.append({
                'mentor_id': mentor_id,
                'mentor_profile': mentor_profile,
                'compatibility_score': compatibility['total_score'],
                'score_breakdown': compatibility['breakdown'],
                'reasons': reasons
            })
        
        # Sort by compatibility score
        matches.sort(key=lambda x: x['compatibility_score'], reverse=True)
        
        return matches[:limit]
    
    def find_mentees_for_mentor(self, mentor_profile, mentee_profiles, limit=10):
        """Find best mentees for a mentor"""
        mentor_id = mentor_profile.get('_id')
        matches = []
        
        for mentee_profile in mentee_profiles:
            mentee_id = mentee_profile.get('_id')
            
            # Skip if same user
            if mentee_id == mentor_id:
                continue
                
            # Calculate compatibility
            compatibility = self.calculate_compatibility_score(mentee_profile, mentor_profile)
            
            # Generate match reasons
            reasons = self.generate_match_reasons(mentee_profile, mentor_profile, compatibility['breakdown'])
            
            matches.append({
                'mentee_id': mentee_id,
                'mentee_profile': mentee_profile,
                'compatibility_score': compatibility['total_score'],
                'score_breakdown': compatibility['breakdown'],
                'reasons': reasons
            })
        
        # Sort by compatibility score
        matches.sort(key=lambda x: x['compatibility_score'], reverse=True)
        
        return matches[:limit]
    
    def generate_match_reasons(self, mentee_profile, mentor_profile, score_breakdown):
        """Generate human-readable match reasons"""
        reasons = []
        
        # Skill-based reasons
        mentee_skills = [skill.get('name', '') for skill in mentee_profile.get('skills', [])]
        mentor_skills = [skill.get('name', '') for skill in mentor_profile.get('skills', [])]
        matching_skills = set(mentee_skills) & set(mentor_skills)
        
        if matching_skills:
            reasons.append(f"Shares {len(matching_skills)} skills: {', '.join(list(matching_skills)[:3])}")
        
        # Interest-based reasons
        mentee_interests = mentee_profile.get('interests', [])
        mentor_interests = mentor_profile.get('interests', [])
        matching_interests = set(mentee_interests) & set(mentor_interests)
        
        if matching_interests:
            reasons.append(f"Common interests: {', '.join(list(matching_interests)[:3])}")
        
        # Experience reasons
        mentor_experience = mentor_profile.get('mentorshipPreferences', {}).get('mentorProfile', {}).get('experience', '0-1')
        if mentor_experience in ['3-5', '5-10', '10+']:
            reasons.append(f"Experienced mentor ({mentor_experience} years)")
        
        # Rating reasons
        mentor_rating = mentor_profile.get('stats', {}).get('rating', {}).get('average', 0)
        if mentor_rating >= 4.0:
            reasons.append(f"Highly rated mentor ({mentor_rating:.1f}/5)")
        
        return reasons[:3]  # Limit to top 3 reasons

# Initialize the matcher
matcher = MentorshipMatcher()

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'service': 'mentorship-matching'
    })

@app.route('/recommend', methods=['POST'])
def get_recommendations():
    """Get AI-powered mentorship recommendations"""
    try:
        data = request.get_json()
        user_id = data.get('userId')
        preferences = data.get('preferences', {})
        skills = data.get('skills', [])
        interests = data.get('interests', [])
        availability = data.get('availability', {})
        
        logger.info(f"Getting recommendations for user {user_id}")
        
        # Build user profile from request data
        user_profile = {
            '_id': user_id,
            'skills': skills,
            'interests': interests,
            'mentorshipPreferences': {
                'availability': availability
            }
        }
        
        # Fetch mentor profiles from database via API call
        try:
            import requests
            api_url = os.environ.get('BACKEND_API_URL', 'http://localhost:3001')
            response = requests.get(f'{api_url}/api/users/search?role=mentor&limit=20')
            
            if response.status_code == 200:
                mentor_profiles = response.json().get('users', [])
            else:
                logger.warning('Failed to fetch mentors from database, using fallback')
                mentor_profiles = []
        except Exception as e:
            logger.error(f'Error fetching mentors: {str(e)}')
            mentor_profiles = []
        
        # Find matches
        matches = matcher.find_mentors_for_mentee(user_profile, mentor_profiles, limit=10)
        
        return jsonify({
            'success': True,
            'matches': matches,
            'total_matches': len(matches),
            'algorithm_version': '1.0'
        })
        
    except Exception as e:
        logger.error(f"Error in recommendations: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/match', methods=['POST'])
def calculate_match():
    """Calculate compatibility score between two users"""
    try:
        data = request.get_json()
        mentee_profile = data.get('menteeProfile')
        mentor_profile = data.get('mentorProfile')
        
        if not mentee_profile or not mentor_profile:
            return jsonify({
                'success': False,
                'error': 'Both mentee and mentor profiles are required'
            }), 400
        
        compatibility = matcher.calculate_compatibility_score(mentee_profile, mentor_profile)
        
        return jsonify({
            'success': True,
            'compatibility': compatibility
        })
        
    except Exception as e:
        logger.error(f"Error in match calculation: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

@app.route('/analyze', methods=['POST'])
def analyze_profiles():
    """Analyze user profiles for insights"""
    try:
        data = request.get_json()
        profiles = data.get('profiles', [])
        
        if not profiles:
            return jsonify({
                'success': False,
                'error': 'No profiles provided'
            }), 400
        
        # Extract skills and interests for analysis
        all_skills = []
        all_interests = []
        
        for profile in profiles:
            skills = profile.get('skills', [])
            interests = profile.get('interests', [])
            
            all_skills.extend([skill.get('name', '') for skill in skills])
            all_interests.extend(interests)
        
        # Find most common skills and interests
        skill_counts = {}
        interest_counts = {}
        
        for skill in all_skills:
            skill_counts[skill] = skill_counts.get(skill, 0) + 1
        
        for interest in all_interests:
            interest_counts[interest] = interest_counts.get(interest, 0) + 1
        
        # Get top skills and interests
        top_skills = sorted(skill_counts.items(), key=lambda x: x[1], reverse=True)[:10]
        top_interests = sorted(interest_counts.items(), key=lambda x: x[1], reverse=True)[:10]
        
        return jsonify({
            'success': True,
            'analysis': {
                'total_profiles': len(profiles),
                'top_skills': top_skills,
                'top_interests': top_interests,
                'skill_diversity': len(set(all_skills)),
                'interest_diversity': len(set(all_interests))
            }
        })
        
    except Exception as e:
        logger.error(f"Error in profile analysis: {str(e)}")
        return jsonify({
            'success': False,
            'error': str(e)
        }), 500

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3002))
    debug = os.environ.get('DEBUG', 'False').lower() == 'true'
    
    logger.info(f"Starting mentorship matching service on IPv6 port {port}")
    app.run(host='::', port=port, debug=debug)
