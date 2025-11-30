const mongoose = require('mongoose');

class Database {
  constructor() {
    this.connection = null;
    this.connect();
  }

  async connect() {
    try {
      const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/rizz-dating';
      
      console.log('🔄 Connecting to MongoDB...');
      
      const options = {
        // REMOVE THESE DEPRECATED OPTIONS:
        // useNewUrlParser: true,        // Remove this line
        // useUnifiedTopology: true,     // Remove this line
        // bufferMaxEntries: 0,          // Remove this line - causing the error!
        // bufferCommands: false,        // Remove this line
        
        // KEEP THESE OPTIONS (they're still valid):
        serverSelectionTimeoutMS: 10000,
        socketTimeoutMS: 45000,
        maxPoolSize: 15,
        minPoolSize: 5,
        retryWrites: true,
        w: 'majority'
      };

      this.connection = await mongoose.connect(MONGODB_URI, options);
      
      console.log('✅ MongoDB Connected Successfully');
      console.log(`📊 Database: ${mongoose.connection.db.databaseName}`);
      console.log(`📍 Host: ${mongoose.connection.host}:${mongoose.connection.port}`);
      console.log(`👥 Connection Pool: ${mongoose.connection.readyState === 1 ? 'Connected' : 'Disconnected'}`);

      this.setupEventListeners();
      
    } catch (error) {
      console.error('💥 MongoDB Connection Error:', error.message);
      console.log('🔄 Attempting to reconnect in 5 seconds...');
      setTimeout(() => this.connect(), 5000);
    }
  }

  // KEEP ALL OTHER METHODS EXACTLY AS THEY ARE
  setupEventListeners() {
    mongoose.connection.on('connected', () => {
      console.log('🔗 Mongoose connected to MongoDB');
    });

    mongoose.connection.on('error', (err) => {
      console.error('❌ Mongoose connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️  Mongoose disconnected from MongoDB');
      console.log('🔄 Attempting to reconnect...');
      setTimeout(() => this.connect(), 5000);
    });

    mongoose.connection.on('reconnected', () => {
      console.log('🔗 Mongoose reconnected to MongoDB');
    });

    // Graceful shutdown
    process.on('SIGINT', this.gracefulShutdown.bind(this));
    process.on('SIGTERM', this.gracefulShutdown.bind(this));
  }

  async gracefulShutdown() {
    console.log('\n🔌 Received shutdown signal. Closing MongoDB connection...');
    
    try {
      await mongoose.connection.close();
      console.log('✅ MongoDB connection closed gracefully');
      process.exit(0);
    } catch (error) {
      console.error('❌ Error closing MongoDB connection:', error);
      process.exit(1);
    }
  }

  // Health check method for monitoring
  async healthCheck() {
    try {
      // Check if connection is alive
      if (mongoose.connection.readyState !== 1) {
        return {
          status: 'unhealthy',
          database: 'MongoDB',
          readyState: mongoose.connection.readyState,
          error: 'Database connection not ready'
        };
      }

      // Ping the database
      await mongoose.connection.db.admin().ping();
      
      return {
        status: 'healthy',
        database: mongoose.connection.db.databaseName,
        readyState: mongoose.connection.readyState,
        host: mongoose.connection.host,
        port: mongoose.connection.port,
        models: Object.keys(mongoose.connection.models),
        collections: Object.keys(mongoose.connection.collections)
      };
    } catch (error) {
      return {
        status: 'unhealthy',
        database: 'MongoDB',
        readyState: mongoose.connection.readyState,
        error: error.message
      };
    }
  }

  // Get connection statistics
  getStats() {
    return {
      readyState: mongoose.connection.readyState,
      host: mongoose.connection.host,
      port: mongoose.connection.port,
      name: mongoose.connection.name,
      database: mongoose.connection.db?.databaseName,
      models: Object.keys(mongoose.connection.models).length,
      collections: Object.keys(mongoose.connection.collections).length
    };
  }

  // Check if database is connected
  isConnected() {
    return mongoose.connection.readyState === 1;
  }

  // Get connection instance
  getConnection() {
    return mongoose.connection;
  }
}

// Create singleton instance
const database = new Database();

module.exports = database;
