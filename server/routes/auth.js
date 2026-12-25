const express = require('express');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { protect } = require('../middleware/auth');

const router = express.Router();

const signToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: process.env.JWT_EXPIRES_IN || '7d' });

const authUser = (u) => ({
  id: u._id,
  name: u.name,
  username: u.username,
  email: u.email,
  avatar: u.avatar || '',
  bio: u.bio || '',
});

const isStr = (v) => typeof v === 'string';
const RESERVED = new Set(['me', 'search', 'suggestions', 'admin', 'api', 'deleted', 'login', 'register']);

// POST /api/auth/register
router.post('/register', async (req, res, next) => {
  try {
    const { name, username, email, password } = req.body || {};

    if (![name, username, email, password].every(isStr)) {
      return res.status(400).json({ message: 'Name, username, email and password are required' });
    }
    const cleanName = name.trim();
    const cleanUsername = username.trim().toLowerCase();
    const cleanEmail = email.trim().toLowerCase();

    if (cleanName.length < 2 || cleanName.length > 50) {
      return res.status(400).json({ message: 'Name must be 2 to 50 characters' });
    }
    if (!/^[a-z0-9_]{3,20}$/.test(cleanUsername)) {
      return res.status(400).json({
        message: 'Username must be 3 to 20 characters: letters, numbers and underscores only',
      });
    }
    if (RESERVED.has(cleanUsername)) {
      return res.status(400).json({ message: 'That username is not available' });
    }
    if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) {
      return res.status(400).json({ message: 'Please enter a valid email address' });
    }
    if (password.length < 6 || password.length > 72) {
      return res.status(400).json({ message: 'Password must be 6 to 72 characters' });
    }

    if (await User.exists({ email: cleanEmail })) {
      return res.status(409).json({ message: 'Email already registered' });
    }
    if (await User.exists({ username: cleanUsername })) {
      return res.status(409).json({ message: 'Username is already taken' });
    }

    const user = await User.create({
      name: cleanName,
      username: cleanUsername,
      email: cleanEmail,
      password,
    });
    res.status(201).json({ token: signToken(user._id), user: authUser(user) });
  } catch (err) {
    if (err.code === 11000) {
      return res.status(409).json({ message: 'Email or username is already in use' });
    }
    next(err);
  }
});

// POST /api/auth/login
router.post('/login', async (req, res, next) => {
  try {
    const { email, password } = req.body || {};
    if (!isStr(email) || !isStr(password) || !email.trim() || !password) {
      return res.status(400).json({ message: 'Email and password are required' });
    }

    const user = await User.findOne({ email: email.trim().toLowerCase() }).select('+password');
    if (!user || !(await user.comparePassword(password))) {
      return res.status(401).json({ message: 'Invalid email or password' });
    }
    res.json({ token: signToken(user._id), user: authUser(user) });
  } catch (err) {
    next(err);
  }
});

// GET /api/auth/me
router.get('/me', protect, async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    res.json({ user: authUser(user) });
  } catch (err) {
    next(err);
  }
});

// PUT /api/auth/password   { currentPassword, newPassword }
router.put('/password', protect, async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body || {};
    if (!isStr(currentPassword) || !isStr(newPassword) || !currentPassword || !newPassword) {
      return res.status(400).json({ message: 'Current password and new password are required' });
    }
    if (newPassword.length < 6 || newPassword.length > 72) {
      return res.status(400).json({ message: 'New password must be 6 to 72 characters' });
    }
    const user = await User.findById(req.user._id).select('+password');
    // 403 (not 401) so the client does not mistake a wrong password for an expired login
    if (!user || !(await user.comparePassword(currentPassword))) {
      return res.status(403).json({ message: 'Current password is incorrect' });
    }
    if (currentPassword === newPassword) {
      return res.status(400).json({ message: 'New password must be different from the current one' });
    }
    user.password = newPassword; // hashed by the model's pre-save hook
    await user.save();
    res.json({ message: 'Password changed', token: signToken(user._id), user: authUser(user) });
  } catch (err) {
    next(err);
  }
});

module.exports = router;
