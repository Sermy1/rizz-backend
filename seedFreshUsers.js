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
        coordinates: [36.8219, -1.2921]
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
  },
  {
    email: "imani@rizz.com",
    password: "rizz2024",
    gender: "female",
    profile: {
      name: "Imani",
      age: 23,
      bio: "Model and activist. Passionate about African culture and women empowerment.",
      hobbies: ["Modeling", "Activism", "Culture", "Fitness"],
      photos: [
        { 
          url: "https://images.unsplash.com/photo-1517841905240-472988babdf9?w=400&h=500&fit=crop",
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

async function seedFreshUsers() {
  try {
    await mongoose.connect('mongodb://localhost:27017/rizz', {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });

    console.log('Connected to MongoDB');

    // Delete ALL existing users except admin
    await User.deleteMany({ email: { $ne: 'admin@rizz.com' } });
    console.log('Cleared all existing users (except admin)');

    // Create new sample users
    for (const userData of sampleUsers) {
      const user = new User(userData);
      await user.save();
      console.log(`✅ Created user: ${user.profile.name}`);
    }

    console.log('\n🎉 SUCCESS! Fresh users created with beautiful images!');
    console.log('👥 New users: Amina, Zahara, Kendi, Makena, Nyah, Imani');
    console.log('📸 All users now have high-quality profile photos');
    
    process.exit(0);
  } catch (error) {
    console.error('❌ Error seeding users:', error);
    process.exit(1);
  }
}

seedFreshUsers();
