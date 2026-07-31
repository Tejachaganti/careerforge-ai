const express = require('express')

const router = express.Router()

const {
  signup,
  login,
  changePassword,
   resetPassword,
  forgotPassword,
} = require('../controllers/authController')

const {
  protect
} = require('../middleware/authMiddleware')

router.post('/signup', signup)

router.post('/login', login)

router.post('/forgot-password', forgotPassword)
router.post(
  "/reset-password/:token",
  resetPassword
);
router.post(
 '/change-password',
  protect,
  changePassword
)

module.exports = router