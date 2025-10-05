// MongoDB initialization script
db = db.getSiblingDB('mentorship-app');

// Create collections with validation
db.createCollection('users', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['email', 'username', 'firstName', 'lastName', 'role'],
      properties: {
        email: {
          bsonType: 'string',
          pattern: '^[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$'
        },
        username: {
          bsonType: 'string',
          minLength: 3,
          maxLength: 30
        },
        role: {
          bsonType: 'string',
          enum: ['mentee', 'mentor', 'both']
        }
      }
    }
  }
});

db.createCollection('mentorships', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['mentor', 'mentee', 'title', 'description', 'status'],
      properties: {
        status: {
          bsonType: 'string',
          enum: ['pending', 'active', 'completed', 'cancelled', 'paused']
        }
      }
    }
  }
});

db.createCollection('chats');

db.createCollection('testimonials', {
  validator: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['author', 'content'],
      properties: {
        'author.userId': {
          bsonType: 'objectId'
        },
        'author.name': {
          bsonType: 'string',
          minLength: 1
        },
        'author.role': {
          bsonType: 'string',
          minLength: 1
        },
        content: {
          bsonType: 'string',
          minLength: 10,
          maxLength: 500
        },
        rating: {
          bsonType: 'int',
          minimum: 1,
          maximum: 5
        },
        status: {
          bsonType: 'string',
          enum: ['pending', 'approved', 'rejected']
        }
      }
    }
  }
});

// Create indexes for better performance
db.users.createIndex({ email: 1 }, { unique: true });
db.users.createIndex({ username: 1 }, { unique: true });
db.users.createIndex({ role: 1 });
db.users.createIndex({ 'skills.name': 1 });
db.users.createIndex({ interests: 1 });

db.mentorships.createIndex({ mentor: 1, status: 1 });
db.mentorships.createIndex({ mentee: 1, status: 1 });
db.mentorships.createIndex({ status: 1 });
db.mentorships.createIndex({ createdAt: -1 });

db.chats.createIndex({ mentorship: 1 });
db.chats.createIndex({ 'participants.user': 1 });
db.chats.createIndex({ 'messages.createdAt': -1 });

db.testimonials.createIndex({ 'author.userId': 1 });
db.testimonials.createIndex({ status: 1 });
db.testimonials.createIndex({ rating: -1 });
db.testimonials.createIndex({ createdAt: -1 });

print('Database initialized successfully!');
