const mongoose = require('mongoose');
const User = require('./models/User');
const bcrypt = require('bcryptjs');

const sampleUsers = [
  {
    email: "amina@rizz.com",
    password: "rizz2024",
    gender: "female",
    profile: {
      name: "Amina",
      age: 24,
      bio: "Fashion designer and art lover. Looking for someone who appreciates creativity and good conversations.",
      hobbies: ["Fashion", "Art", "Travel", "Photography"],
      photos: [
        { 
          url: "https://images.unsplash.com/photo-1544005313-94ddf0286df2?w=400&h=500&fit=crop", 
          isVerified: true, 
          isPrimary: true 
        }
      ],
      location: {
        type: "Point",
        coordinates: [36.8219, -1.2921] // Nairobi coordinates
      },
      city: "Nairobi",
      country: "Kenya"
    }
  },
  {
    email: "zahara@rizz.com", 
    password: "rizz2024",
    gender: "female",
    profile: {
      name: "Zahara",
      age: 26,
      bio: "Medical student passionate about community health. Love hiking and trying new restaurants.",
      hobbies: ["Medicine", "Hiking", "Food", "Reading"],
      photos: [
        { 
          url: "https://images.unsplash.com/photo-1488426862026-3ee34a7d66df?w=400&h=500&fit=crop",
          isVerified: true,
          isPrimary: true
        }
      ],
      location: {
        type: "Point", 
        coordinates: [36.8219, -1.2921]
      },
      city: "Nairobi",
      country: "Kenya"
    }
  },
  {
    email: "kendi@rizz.com",
    password: "rizz2024", 
    gender: "female",
    profile: {
      name: "Kendi",
      age: 22,
      bio: "Software developer by day, dancer by night. Always up for an adventure!",
      hobbies: ["Coding", "Dancing", "Adventure", "Music"],
      photos: [
        { 
          url: "https://images.unsplash.com/photo-1531123897727-8f129e1688ce?w=400&h=500&fit=crop",
          isVerified: true,
          isPrimary: true
        }
      ],
      location: {
        type: "Point",
        coordinates: [36.8219, -1.2921]
      },
      city: "Nairobi", 
      country: "Kenya"
    }
  },
  {
    email: "makena@rizz.com",
    password: "rizz2024",
    gender: "female", 
    profile: {
      name: "Makena",
      age: 28,
      bio: "Entrepreneur building my fashion brand. Love coffee dates and deep conversations.",
      hobbies: ["Business", "Fashion", "Coffee", "Networking"],
      photos: [
        { 
          url: "https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?w=400&h=500&fit=crop",
          isVerified: true,
          isPrimary: true
        }
      ],
      location: {
        type: "Point",
        coordinates: [36.8219, -1.2921]
      },
      city: "Nairobi",
      country: "Kenya"
    }
  },
  {
    email: "nyah@rizz.com",
    password: "rizz2024",
    gender: "female",
    profile: {
      name: "Nyah", 
      age: 25,
      bio: "Teacher and nature enthusiast. Believe in making the world a better place.",
      hobbies: ["Teaching", "Nature", "Volunteering", "Yoga"],
      photos: [
        { 
          url: "https://images.unsplash.com/photo-1494790108755-2616b612b786?w=400&h=500&fit=crop",
          isVerified: true,
          isPrimary: true
        }
      ],
      location: {
        type: "Point",
        coordinates: [36.8219, -1.2921]
      },
      city: "Nairobi",
      country: "Kenya"
    }
  }
];

async function seedUsers() {
  try {
    // Connect to MongoDB
    await mongoose.connect('mongodb://localhost:27017/rizz', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB');

    // Clear existing sample users
    await User.deleteMany({ email: { $regex: /@rizz\.com$/ } });
    console.log('Cleared existing sample users');

    // Create sample users
    for (const userData of sampleUsers) {
      const user = new User(userData);
      await user.save();
      console.log(`Created user: ${user.profile.name}`);
    }

    console.log('Sample users created successfully!');
    process.exit(0);
  } catch (error) {
    console.error('Error seeding users:', error);
    process.exit(1);
  }
}

seedUsers();
