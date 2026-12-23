const User = require('../models/User')

class UserRepository {
  async create(userData) {
    return await User.create(userData)
  }

  async findById(id) {
    return await User.findById(id)
  }

  async findByEmail(email) {
    return await User.findOne({
      email: email.toLowerCase().trim(),
    })
  }

  async findByGoogleId(googleId) {
    if (!googleId) return null;
    return await User.findOne({ googleId });
  }

  async updateById(id, updateData) {
    return await User.findByIdAndUpdate(id, updateData, {
      new: true,
      runValidators: true,
    })
  }

  async findByResetToken(hashedToken) {
  return await User.findOne({
    passwordResetToken: hashedToken,
    passwordResetExpires: { $gt: Date.now() },
  });
}

  async save(user) {
    return await user.save()
  }
}

module.exports = new UserRepository()