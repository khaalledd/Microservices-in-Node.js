const express = require('express');
const { register, login, refreshTokenController, logout } = require('../controllers/identity-controller');

const router = express.Router();

router.post('/register', register);
router.post('/login', login);
router.post('/refresh-token', refreshTokenController);
router.post('/logout', logout);

module.exports = router;