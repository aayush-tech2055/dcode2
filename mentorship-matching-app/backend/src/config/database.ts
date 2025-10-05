import mongoose from 'mongoose';

let memoryServer: any = null;

export const connectDatabase = async (): Promise<void> => {
  try {
    let mongoURI = process.env.MONGODB_URI;

    // Use in-memory MongoDB if URI is not provided or explicitly set to 'memory'
    if (!mongoURI || mongoURI.toLowerCase() === 'memory') {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      mongoURI = memoryServer.getUri();
      console.log('🧠 Using in-memory MongoDB instance for development');
    }

    await mongoose.connect(mongoURI!, {});

    console.log('🍃 MongoDB connected successfully');
    
    // Handle connection events
    mongoose.connection.on('error', (error) => {
      console.error('❌ MongoDB connection error:', error);
    });

    mongoose.connection.on('disconnected', () => {
      console.warn('⚠️ MongoDB disconnected');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('🔄 MongoDB reconnected');
    });

    // Graceful shutdown handling
    const shutdown = async () => {
      await mongoose.connection.close();
      if (memoryServer) {
        await memoryServer.stop();
      }
      console.log('🛑 MongoDB connection closed through app termination');
      process.exit(0);
    };

    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);

  } catch (error) {
    console.error('❌ Failed to connect to MongoDB:', error);
    throw error;
  }
};

export default connectDatabase;
