from flask import Flask, request, jsonify
from flask_cors import CORS
import json
import os
from datetime import datetime
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

app = Flask(__name__)
CORS(app)

class BasicMentorshipMatcher:
    def __init__(self):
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
        exact_matches = set(mentee_skill_names)
        mentor_skills_set = set(mentor_skill_names)
        
        # Find intersection
        intersection = len(exact_matches & mentor_skills_set)
        union = len(exact_matches | mentor_skills_set)
        
        if union == 0:
            return 0.0
            
        return intersection / union
    
    def calculate_interest_compatibility(self, mentee_interests, mentor_interests):
        """Calculate interest-based compatibility score"""
        if not mentee_interests or not mentor_interests:
            return 0.0
            
        mentee_set = set(mentee_interests)
        mentor_set = set(mentor_interests)
        
        intersection = len(mentee_set & mentor_set)
        union = len(mentee_set | mentor_set)
        
        if union == 0:
            return 0.0
            
        return intersection / union
    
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
    
    def calculate_rating_score(self, mentor_rating):
        """Calculate rating-based score"""
        if not mentor_rating:
            return 0.5
        return mentor_rating.get('average', 0) / 5
    
    def calculate_compatibility_score(self, mentee_profile, mentor_profile):
        """Calculate overall compatibility score between mentee and mentor"""
        scores = {}
        
        # Skill compatibility (40% weight)
        mentee_skills = mentee_profile.get('skills', [])
        mentor_skills = mentor_profile.get('skills', [])
        scores['skill'] = self.calculate_skill_compatibility(mentee_skills, mentor_skills)
        
        # Interest compatibility (30% weight)
        mentee_interests = mentee_profile.get('interests', [])
        mentor_interests = mentor_profile.get('interests', [])
        scores['interest'] = self.calculate_interest_compatibility(mentee_interests, mentor_interests)
        
        # Experience score (20% weight)
        mentor_experience = mentor_profile.get('mentorshipPreferences', {}).get('mentorProfile', {}).get('experience', '0-1')
        scores['experience'] = self.calculate_experience_score(mentor_experience)
        
        # Rating score (10% weight)
        mentor_stats = mentor_profile.get('stats', {})
        mentor_rating = mentor_stats.get('rating', {})
        scores['rating'] = self.calculate_rating_score(mentor_rating)
        
        # Calculate weighted average
        weights = {
            'skill': 0.40,
            'interest': 0.30,
            'experience': 0.20,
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
        
        return reasons[:3]  # Top 3 reasons

# Initialize the matcher
matcher = BasicMentorshipMatcher()

@app.route('/health', methods=['GET'])
def health_check():
    """Health check endpoint"""
    return jsonify({
        'status': 'healthy',
        'timestamp': datetime.now().isoformat(),
        'service': 'mentorship-matching-basic',
        'algorithm': 'basic-compatibility'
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
        
        # For demo purposes, create some test mentors
        mentor_profiles = [
            {
                '_id': 'mentor1',
                'firstName': 'Alice',
                'lastName': 'Johnson',
                'skills': [
                    {'name': 'JavaScript', 'level': 'expert'},
                    {'name': 'React', 'level': 'advanced'},
                    {'name': 'Node.js', 'level': 'expert'}
                ],
                'interests': ['web-development', 'open-source', 'mentoring'],
                'mentorshipPreferences': {
                    'mentorProfile': {
                        'experience': '5-10'
                    }
                },
                'stats': {'rating': {'average': 4.8, 'count': 25}}
            },
            {
                '_id': 'mentor2',
                'firstName': 'Bob',
                'lastName': 'Smith',
                'skills': [
                    {'name': 'Python', 'level': 'expert'},
                    {'name': 'Data Science', 'level': 'advanced'},
                    {'name': 'Machine Learning', 'level': 'expert'}
                ],
                'interests': ['data-science', 'ai', 'research'],
                'mentorshipPreferences': {
                    'mentorProfile': {
                        'experience': '10+'
                    }
                },
                'stats': {'rating': {'average': 4.9, 'count': 30}}
            },
            {
                '_id': 'mentor3',
                'firstName': 'Carol',
                'lastName': 'Davis',
                'skills': [
                    {'name': 'Java', 'level': 'advanced'},
                    {'name': 'Spring', 'level': 'expert'},
                    {'name': 'Microservices', 'level': 'advanced'}
                ],
                'interests': ['backend-development', 'architecture', 'devops'],
                'mentorshipPreferences': {
                    'mentorProfile': {
                        'experience': '3-5'
                    }
                },
                'stats': {'rating': {'average': 4.5, 'count': 15}}
            }
        ]
        
        # Find matches
        matches = matcher.find_mentors_for_mentee(user_profile, mentor_profiles, limit=10)
        
        return jsonify({
            'success': True,
            'matches': matches,
            'total_matches': len(matches),
            'algorithm_version': 'basic-1.0'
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

if __name__ == '__main__':
    port = int(os.environ.get('PORT', 3002))
    debug = os.environ.get('DEBUG', 'False').lower() == 'true'
    
    logger.info(f"Starting basic mentorship matching service on port {port}")
    app.run(host='localhost', port=port, debug=debug)
