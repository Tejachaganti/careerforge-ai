const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const ApiError = require("../utils/ApiError");

const userRepository = require("../repositories/user.repository");
const emailService = require("./email/email.service");
const resetPasswordTemplate = require("./email/templates/resetPassword.template");

class AuthService {
  createToken(userId) {
    if (!process.env.JWT_SECRET) {
      throw new ApiError(500, "JWT_SECRET is not configured");
    }

    return jwt.sign(
      { id: userId },
      process.env.JWT_SECRET,
      {
        expiresIn: process.env.JWT_EXPIRES_IN || "7d",
      }
    );
  }

  sanitizeUser(user) {
    return {
      _id: user._id,
      name: user.name,
      email: user.email,
      ...(user.avatar && { avatar: user.avatar }),
      ...(user.authProvider && { authProvider: user.authProvider }),
    };
  }

  async hashPassword(password) {
    return bcrypt.hash(password, 12);
  }

  async comparePassword(password, hash) {
    return bcrypt.compare(password, hash);
  }

  generateResetToken() {
    const token = crypto.randomBytes(32).toString("hex");

    return {
      token,
      hashedToken: crypto
        .createHash("sha256")
        .update(token)
        .digest("hex"),
    };
  }

  async signup({ name, email, password }) {
    if (!name || !email || !password) {
      throw new ApiError(
        400,
        "Name, email, and password are required"
      );
    }

    if (password.length < 6) {
      throw new ApiError(
        400,
        "Password must be at least 6 characters"
      );
    }

    const normalizedEmail = email.toLowerCase().trim();

    const existingUser =
      await userRepository.findByEmail(normalizedEmail);

    if (existingUser) {
      throw new ApiError(
        409,
        "User already exists"
      );
    }

    const user =
      await userRepository.create({
        name: name.trim(),
        email: normalizedEmail,
        password:
          await this.hashPassword(password),
      });

    return {
      message: "User registered successfully",
      user: this.sanitizeUser(user),
    };
  }

  async login({ email, password }) {
    if (!email || !password) {
      throw new ApiError(
        400,
        "Email and password are required"
      );
    }

    const user =
      await userRepository.findByEmail(email);

    if (!user) {
      throw new ApiError(
        401,
        "Invalid credentials"
      );
    }

    if (!user.password) {
      throw new ApiError(
        401,
        "This account was created using Google. Please continue with Google."
      );
    }

    const isMatch =
      await this.comparePassword(
        password,
        user.password
      );

    if (!isMatch) {
      throw new ApiError(
        401,
        "Invalid credentials"
      );
    }

    return {
      message: "Login successful",
      token: this.createToken(user._id),
      user: this.sanitizeUser(user),
    };
  }

  async loginOrCreateGoogleUser(payload) {
    if (!payload || !payload.sub || !payload.email) {
      throw new ApiError(400, "Invalid Google user identity");
    }

    if (payload.email_verified !== true) {
      throw new ApiError(400, "Google email is not verified");
    }

    const normalizedEmail = payload.email.toLowerCase().trim();
    const googleId = String(payload.sub).trim();
    if (!googleId) {
      throw new ApiError(400, "Invalid Google user identity");
    }

    // 1. Existing Google-linked account lookup by verified Google subject ID
    let user = await userRepository.findByGoogleId(googleId);
    if (user) {
      if (!user.avatar && payload.picture) {
        user.avatar = payload.picture;
        await userRepository.save(user);
      }
      return {
        message: "Login successful",
        token: this.createToken(user._id),
        user: this.sanitizeUser(user),
      };
    }

    // 2. Existing account lookup by verified normalized email
    user = await userRepository.findByEmail(normalizedEmail);
    if (user) {
      // Prevent linking if account is already bound to a different Google subject
      if (user.googleId && user.googleId !== googleId) {
        throw new ApiError(
          409,
          "This email is already associated with a different Google account"
        );
      }

      // Safely link verified Google identity while preserving local password/authProvider
      user.googleId = googleId;
      user.isEmailVerified = true;
      if (!user.avatar && payload.picture) {
        user.avatar = payload.picture;
      }

      try {
        await userRepository.save(user);
      } catch (err) {
        if (err && err.code === 11000) {
          throw new ApiError(
            409,
            "Google identity collision detected. Please try signing in again."
          );
        }
        throw err;
      }

      return {
        message: "Login successful",
        token: this.createToken(user._id),
        user: this.sanitizeUser(user),
      };
    }

    // 3. Register brand-new Google account without creating duplicates
    try {
      const newUser = await userRepository.create({
        name:
          (payload.name && payload.name.trim()) ||
          normalizedEmail.split("@")[0],
        email: normalizedEmail,
        googleId,
        avatar: payload.picture || undefined,
        authProvider: "google",
        isEmailVerified: true,
      });

      return {
        message: "Login successful",
        token: this.createToken(newUser._id),
        user: this.sanitizeUser(newUser),
      };
    } catch (err) {
      if (err && err.code === 11000) {
        const raceByGoogle = await userRepository.findByGoogleId(googleId);
        if (raceByGoogle) {
          return {
            message: "Login successful",
            token: this.createToken(raceByGoogle._id),
            user: this.sanitizeUser(raceByGoogle),
          };
        }
        const raceByEmail = await userRepository.findByEmail(normalizedEmail);
        if (raceByEmail && raceByEmail.googleId && raceByEmail.googleId !== googleId) {
          throw new ApiError(
            409,
            "This email is already associated with a different Google account"
          );
        }
        throw new ApiError(
          409,
          "Account creation conflict. Please try signing in again."
        );
      }
      throw err;
    }
  }

    async changePassword(userId, { currentPassword, newPassword }) {
    if (!currentPassword || !newPassword) {
      throw new ApiError(
        400,
        "Current password and new password are required"
      );
    }

    if (newPassword.length < 6) {
      throw new ApiError(
        400,
        "Password must be at least 6 characters"
      );
    }

    const user = await userRepository.findById(userId);

    if (!user) {
      throw new ApiError(404, "User not found");
    }

    if (!user.password) {
      throw new ApiError(
        400,
        "Password login is not enabled for this Google account"
      );
    }

    const isMatch = await this.comparePassword(
      currentPassword,
      user.password
    );

    if (!isMatch) {
      throw new ApiError(
        400,
        "Current password is incorrect"
      );
    }

    user.password = await this.hashPassword(
      newPassword
    );

    await userRepository.save(user);

    return {
      message: "Password updated successfully",
    };
  }

  async forgotPassword(email) {
    if (!email) {
      throw new ApiError(400, "Email is required");
    }

    const normalizedEmail = email
      .toLowerCase()
      .trim();

    const user =
      await userRepository.findByEmail(
        normalizedEmail
      );

    // Prevent email enumeration
    if (!user) {
      return {
        message:
          "If an account exists with this email, a password reset link has been sent.",
      };
    }

    const {
      token: resetToken,
      hashedToken,
    } = this.generateResetToken();

    user.passwordResetToken = hashedToken;
    user.passwordResetExpires =
      Date.now() + 15 * 60 * 1000;

    await userRepository.save(user);

    const primaryClientUrl = (process.env.CLIENT_URL || "")
      .split(",")[0]
      .trim()
      .replace(/\/+$/, "");

    const resetLink =
      `${primaryClientUrl}/reset-password/${resetToken}`;

    const html = resetPasswordTemplate({
      name: user.name,
      resetLink,
    });

    await emailService.sendEmail({
      to: user.email,
      subject: "Reset your CareerForge AI password",
      html,
    });

    return {
      message:
        "If an account exists with this email, a password reset link has been sent.",
    };
  }
    async resetPassword(token, newPassword) {
    if (!token) {
      throw new ApiError(
        400,
        "Reset token is required"
      );
    }

    if (!newPassword) {
      throw new ApiError(
        400,
        "Password is required"
      );
    }

    if (newPassword.length < 6) {
      throw new ApiError(
        400,
        "Password must be at least 6 characters"
      );
    }

    const hashedToken = crypto
      .createHash("sha256")
      .update(token)
      .digest("hex");

    const user =
      await userRepository.findByResetToken(
        hashedToken
      );

    if (!user) {
      throw new ApiError(
        400,
        "Invalid or expired reset token"
      );
    }

    user.password = await this.hashPassword(
      newPassword
    );

    user.passwordResetToken = undefined;
    user.passwordResetExpires = undefined;

    await userRepository.save(user);

    return {
      message: "Password reset successfully",
    };
  }
}

module.exports = new AuthService();