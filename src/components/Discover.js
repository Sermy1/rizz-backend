import React, { useState, useEffect } from 'react';
import {
  Card,
  CardContent,
  CardMedia,
  Typography,
  Box,
  IconButton,
  Chip,
  Dialog,
  DialogContent,
  Alert,
  Snackbar,
  LinearProgress
} from '@mui/material';
import { Favorite, Close, LocationOn, Verified } from '@mui/icons-material';
import axios from 'axios';

function Discover() {
  const [users, setUsers] = useState([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedUser, setSelectedUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [matchAlert, setMatchAlert] = useState({ open: false, message: '' });
  const [swipeInfo, setSwipeInfo] = useState({ remaining: 50, isPremium: false });

  useEffect(() => {
    loadUsers();
  }, []);

  const loadUsers = async () => {
    try {
      setLoading(true);
      const response = await axios.get('http://localhost:5000/api/users/discover');
      
      if (response.data.success) {
        setUsers(response.data.users);
        setSwipeInfo({
          remaining: response.data.remainingSwipes,
          isPremium: response.data.isPremium
        });
      } else {
        setError('Failed to load users');
      }
    } catch (error) {
      setError('Error connecting to server');
      console.error('Load users error:', error);
    } finally {
      setLoading(false);
    }
  };

  const handleSwipe = async (action) => {
    if (users.length === 0 || currentIndex >= users.length) return;
    
    const currentUser = users[currentIndex];
    
    try {
      const response = await axios.post('http://localhost:5000/api/users/swipe', {
        targetUserId: currentUser.id,
        action
      });

      if (response.data.success) {
        // Update swipe info
        setSwipeInfo({
          remaining: response.data.remainingSwipes,
          isPremium: response.data.isPremium
        });

        // Show match alert if it's a match
        if (response.data.isMatch) {
          setMatchAlert({
            open: true,
            message: response.data.message
          });
        }

        // Move to next user or reload if no more users
        if (currentIndex < users.length - 1) {
          setCurrentIndex(currentIndex + 1);
        } else {
          // Reload more users
          loadUsers();
          setCurrentIndex(0);
        }

        // Show swipe limit warning
        if (response.data.remainingSwipes === 0 && !response.data.isPremium) {
          setError('Daily swipe limit reached! Upgrade to premium for unlimited swipes.');
        }
      }
    } catch (error) {
      if (error.response?.data?.limitReached) {
        setError(error.response.data.message);
      } else {
        setError('Error processing swipe');
      }
      console.error('Swipe error:', error);
    }
  };

  const getMatchColor = (score) => {
    if (score >= 80) return '#4caf50'; // Green
    if (score >= 60) return '#ff9800'; // Orange
    return '#f44336'; // Red
  };

  if (loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: 'white' }}>
        <Box sx={{ textAlign: 'center' }}>
          <Typography variant="h6" sx={{ mb: 2 }}>Finding potential matches...</Typography>
          <LinearProgress sx={{ width: 200, margin: '0 auto' }} />
        </Box>
      </Box>
    );
  }

  if (users.length === 0 && !loading) {
    return (
      <Box sx={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: 'white' }}>
        <Typography variant="h6" sx={{ textAlign: 'center' }}>
          No more users in your area right now. 
          <br />
          <Typography variant="body2" sx={{ color: '#ccc', mt: 1 }}>
            Check back later or adjust your preferences.
          </Typography>
        </Typography>
      </Box>
    );
  }

  const currentUser = users[currentIndex];

  return (
    <Box sx={{ height: '100%', position: 'relative', color: 'white' }}>
      {/* Header with swipe info */}
      <Box sx={{ textAlign: 'center', mb: 2, p: 2 }}>
        <Typography variant="h4" sx={{ color: '#ff2e63', mb: 1 }}>
          Discover
        </Typography>
        {!swipeInfo.isPremium && (
          <Typography variant="body2" sx={{ color: '#ccc' }}>
            {swipeInfo.remaining === 'unlimited' ? 'Unlimited swipes' : `${swipeInfo.remaining} swipes left today`}
          </Typography>
        )}
      </Box>
      
      {/* User Card */}
      <Card sx={{ 
        maxWidth: 400, 
        margin: 'auto', 
        position: 'relative', 
        height: '70vh', 
        background: 'rgba(255,255,255,0.1)', 
        backdropFilter: 'blur(10px)', 
        border: '1px solid rgba(255,46,99,0.3)',
        cursor: 'pointer'
      }}>
        <CardMedia
          component="img"
          height="400"
          image={currentUser.photos[0]?.url || `https://via.placeholder.com/400x500/ff2e63/ffffff?text=${currentUser.name}`}
          alt={currentUser.name}
          onClick={() => setSelectedUser(currentUser)}
        />
        
        {/* Match Score Badge */}
        <Box sx={{ 
          position: 'absolute', 
          top: 10, 
          right: 10, 
          background: getMatchColor(currentUser.matchScore),
          color: 'white',
          padding: '4px 8px',
          borderRadius: '12px',
          fontSize: '0.8rem',
          fontWeight: 'bold'
        }}>
          {currentUser.matchScore}% Match
        </Box>

        <CardContent>
          <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 1 }}>
            <Typography variant="h5" sx={{ color: 'white' }}>
              {currentUser.name}, {currentUser.age}
              {currentUser.hasVerifiedPhotos && (
                <Verified sx={{ color: '#4caf50', fontSize: '1rem', ml: 0.5 }} />
              )}
            </Typography>
            {currentUser.isOnline && (
              <Box sx={{ display: 'flex', alignItems: 'center' }}>
                <Box sx={{ 
                  width: 8, 
                  height: 8, 
                  backgroundColor: '#4caf50', 
                  borderRadius: '50%',
                  mr: 0.5 
                }} />
                <Typography variant="caption" sx={{ color: '#4caf50' }}>
                  Online
                </Typography>
              </Box>
            )}
          </Box>
          
          <Box sx={{ display: 'flex', alignItems: 'center', mb: 1 }}>
            <LocationOn fontSize="small" sx={{ color: '#ff2e63' }} />
            <Typography variant="body2" sx={{ color: '#ccc' }}>
              {currentUser.distance} miles away
            </Typography>
          </Box>
          
          <Typography variant="body2" sx={{ mb: 2, color: '#eee', minHeight: '40px' }}>
            {currentUser.bio}
          </Typography>
          
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
            {currentUser.hobbies.slice(0, 4).map((hobby, index) => (
              <Chip 
                key={index} 
                label={hobby} 
                size="small" 
                variant="outlined" 
                sx={{ color: '#ff2e63', borderColor: '#ff2e63' }} 
              />
            ))}
          </Box>
        </CardContent>
      </Card>

      {/* Swipe Buttons */}
      <Box sx={{ position: 'absolute', bottom: 80, left: 0, right: 0, display: 'flex', justifyContent: 'center', gap: 4 }}>
        <IconButton
          sx={{ 
            backgroundColor: 'rgba(255,255,255,0.9)', 
            boxShadow: 2, 
            width: 70, 
            height: 70,
            '&:hover': { backgroundColor: 'white' },
            '&:disabled': { opacity: 0.5 }
          }}
          onClick={() => handleSwipe('pass')}
          disabled={swipeInfo.remaining === 0 && !swipeInfo.isPremium}
        >
          <Close sx={{ color: 'red', fontSize: 30 }} />
        </IconButton>
        <IconButton
          sx={{ 
            backgroundColor: 'rgba(255,255,255,0.9)', 
            boxShadow: 2, 
            width: 70, 
            height: 70,
            '&:hover': { backgroundColor: 'white' },
            '&:disabled': { opacity: 0.5 }
          }}
          onClick={() => handleSwipe('like')}
          disabled={swipeInfo.remaining === 0 && !swipeInfo.isPremium}
        >
          <Favorite sx={{ color: '#ff2e63', fontSize: 30 }} />
        </IconButton>
      </Box>

      {/* User Detail Dialog */}
      <Dialog open={!!selectedUser} onClose={() => setSelectedUser(null)} maxWidth="md" fullWidth>
        <DialogContent sx={{ background: 'linear-gradient(135deg, #000000 0%, #2d0000 100%)', color: 'white' }}>
          {selectedUser && (
            <Box>
              <Box sx={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', mb: 2 }}>
                <Typography variant="h4" sx={{ color: '#ff2e63' }}>{selectedUser.name}</Typography>
                <Box sx={{ 
                  background: getMatchColor(selectedUser.matchScore),
                  color: 'white',
                  padding: '4px 12px',
                  borderRadius: '16px',
                  fontSize: '0.9rem',
                  fontWeight: 'bold'
                }}>
                  {selectedUser.matchScore}% Match
                </Box>
              </Box>
              
              <Typography variant="h6" color="text.secondary" sx={{ color: '#ccc', mb: 3 }}>
                {selectedUser.age} years old • {selectedUser.distance} miles away
                {selectedUser.isOnline && (
                  <span style={{ color: '#4caf50', marginLeft: '10px' }}>• Online Now</span>
                )}
              </Typography>
              
              <Typography variant="body1" sx={{ mt: 2, color: '#eee', mb: 3 }}>
                {selectedUser.bio}
              </Typography>

              {selectedUser.hobbies.length > 0 && (
                <Box sx={{ mb: 3 }}>
                  <Typography variant="h6" sx={{ color: '#ff2e63', mb: 1 }}>Interests</Typography>
                  <Box sx={{ display: 'flex', gap: 1, flexWrap: 'wrap' }}>
                    {selectedUser.hobbies.map((hobby, index) => (
                      <Chip 
                        key={index} 
                        label={hobby} 
                        variant="outlined" 
                        sx={{ color: '#ff2e63', borderColor: '#ff2e63' }} 
                      />
                    ))}
                  </Box>
                </Box>
              )}
            </Box>
          )}
        </DialogContent>
      </Dialog>

      {/* Error Snackbar */}
      <Snackbar open={!!error} autoHideDuration={6000} onClose={() => setError('')}>
        <Alert onClose={() => setError('')} severity="error" sx={{ width: '100%' }}>
          {error}
        </Alert>
      </Snackbar>

      {/* Match Alert */}
      <Snackbar 
        open={matchAlert.open} 
        autoHideDuration={5000} 
        onClose={() => setMatchAlert({ ...matchAlert, open: false })}
        anchorOrigin={{ vertical: 'top', horizontal: 'center' }}
      >
        <Alert 
          onClose={() => setMatchAlert({ ...matchAlert, open: false })} 
          severity="success" 
          sx={{ width: '100%', background: '#ff2e63', color: 'white' }}
        >
          {matchAlert.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}

export default Discover;
