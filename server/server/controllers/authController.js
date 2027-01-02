const authService = require('../services/auth.service')
const googleAuthService = require('../services/googleAuth.service')

const signup = async (req, res) => {
  try {
    const result = await authService.signup(req.body)

    return res.status(201).json(result)
  } catch (error) {
    const status =
      error.message === 'User already exists'
        ? 409
        : 400

    return res.status(status).json({
      message: error.message,
    })
  }
}

const login = async (req, res) => {
  try {
    const result = await authService.login(req.body)

    return res.status(200).json(result)
  } catch (error) {
    const status =
      error.statusCode ||
      error.status ||
      (error.message === 'Invalid credentials' ? 401 : 500)

    return res.status(status).json({
      message: error.message,
    })
  }
}

const changePassword = async (req, res) => {
  try {
    const result = await authService.changePassword(
      req.user._id,
      req.body
    )

    return res.status(200).json(result)
  } catch (error) {
    const status =
      error.message === 'Current password is incorrect'
        ? 400
        : error.message === 'User not found'
        ? 404
        : 400

    return res.status(status).json({
      message: error.message,
    })
  }
}
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body

    const result = await authService.forgotPassword(email)

    return res.status(200).json(result)
  } catch (error) {
    return res.status(500).json({
      message: error.message,
    })
  }
}
const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    const result = await authService.resetPassword(
      token,
      password
    );

    return res.status(200).json(result);
  } catch (error) {
    return res.status(400).json({
      message: error.message,
    });
  }
};
const getGoogleConfig = (req, res) => {
  const config = googleAuthService.getConfig()
  return res.status(200).json({
    success: true,
    data: config,
  })
}

const googleAuth = async (req, res) => {
  try {
    const { credential } = req.body || {}
    if (!credential || typeof credential !== 'string' || !credential.trim()) {
      return res.status(400).json({
        message: 'Google credential token is required',
      })
    }

    if (!googleAuthService.isConfigured()) {
      return res.status(503).json({
        message:
          'Google sign-in is not configured for this environment. Please configure GOOGLE_CLIENT_ID or use email and password.',
      })
    }

    const payload = await googleAuthService.verifyIdToken(credential)
    const result = await authService.loginOrCreateGoogleUser(payload)

    return res.status(200).json(result)
  } catch (error) {
    const status = error.statusCode || error.status || 401
    return res.status(status).json({
      message: error.message || 'Google authentication failed',
    })
  }
}

module.exports = {
  signup,
  login,
  changePassword,
   forgotPassword,
    resetPassword,
  getGoogleConfig,
  googleAuth,
}