const User = require("../models/authModel");
const bcrypt = require("bcrypt");
const generateTokenAndSetCookies = require("../utils/generateToken");
const { authCookieClearOptions } = require("../utils/authCookieOptions");
const {
    generateResetToken,
    hashResetToken,
    RESET_TOKEN_TTL_MS,
} = require("../utils/passwordResetToken");
const { sendPasswordResetEmail } = require("../services/mail/passwordResetEmail");
const { PASSWORD_MIN } = require("../config/authConstants");
const FORGOT_PASSWORD_MESSAGE =
    "If an account exists for that email, we sent password reset instructions.";

const normalizeEmail = (email) => String(email || "").trim().toLowerCase();

const signup = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON with Content-Type: application/json.",
            });
        }

        const { username, password } = req.body;
        const email = normalizeEmail(req.body.email);

        if (!email || !password || !username) {
            return res.status(400).json({ message: "Email, username, and password are required." });
        }

        // Check password length
        if (password.length < PASSWORD_MIN) {
            return res.status(400).json({
                message: `Password must be at least ${PASSWORD_MIN} characters.`,
            });
        }

        // Check if email already exists
        const existingEmail = await User.findOne({ email: email });
        if (existingEmail) {
            return res.status(400).json({ message: "Email already exists." });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newUser = new User({
            username,
            email,
            password: hashedPassword,
        });
        await newUser.save();
        const token = generateTokenAndSetCookies(res, newUser._id);

        res.status(200).json({
            success: true,
            token,
            newUser: {
                ...newUser._doc,
                password: undefined,
            },
            message: "User created successfully",
        });
    } catch (error) {
        console.log("Error in signup", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const login = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON with Content-Type: application/json.",
            });
        }

        const email = normalizeEmail(req.body.email);
        const { password } = req.body;

        if (!email || !password)
            return res.status(400).json({ message: "Email or password required." });

        const user = await User.findOne({ email }).exec();

        if (!user) return res.status(404).json({ message: "User not found." });

        if (user.status === "suspended") {
            return res.status(403).json({
                message: "This account has been suspended. Contact support.",
            });
        }
        if (user.status === "inactive") {
            return res.status(403).json({
                message: "This account is inactive. Contact support to reactivate.",
            });
        }

        const correctPassword = await bcrypt.compare(password, user.password);
        if (!correctPassword)
            return res.status(400).json({ message: "Incorrect password" });
        const token = generateTokenAndSetCookies(res, user._id);

        res.status(200).json({
            success: true,
            token,
            user: {
                ...user._doc,
                password: "********",
            },
            message: "User logged in successfully",
        });
    } catch (error) {
        console.log("Error in user login", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const noStoreAuth = (res) => {
    res.set(
        "Cache-Control",
        "private, no-store, no-cache, must-revalidate"
    );
};

const logout = async (req, res) => {
    try {
        noStoreAuth(res);
        res.clearCookie("token", authCookieClearOptions());
        res.status(200).json({
            success: true,
            message: "User logged out successfully",
        });
    } catch (error) {
        console.log("Error in logging out", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getCurrentUser = async (req, res) => {
    try {
        noStoreAuth(res);
        const user = req.user;
        if (!user) return res.status(404).json({ message: "User not found" });
        res.status(200).json({
            success: true,
            user: {
                ...user._doc,
                password: "********",
            },
        });
    } catch (error) {
        console.log("Error in getting current user", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const getAllUsers = async (req, res) => {
    try {
        const loggedInUserId = req.user.id;
        const users = await User.find({ _id: { $ne: loggedInUserId } });

        const sanitizedUsers = users.map((user) => {
            const { password, ...rest } = user._doc;
            return rest;
        });

        res.status(200).json({
            success: true,
            message: "All users fetched successfully",
            users: sanitizedUsers,
        });
    } catch (error) {
        console.error("Error in fetching all users", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateUserRole = async (req, res) => {
    try {
        const { id } = req.params;
        const { newRole } = req.body;

        if (!["user", "admin", "manager"].includes(newRole)) {
            return res.status(400).json({
                message: "Invalid role. Must be 'user', 'manager', or 'admin'.",
            });
        }

        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        user.role = newRole;
        await user.save();

        // TODO(notifications): notify user on role change when notification service exists
        // await createNotification(user._id, 'role_change', 'Role Changed', `...`, null, { newRole });

        return res.status(200).json({
            success: true,
            message: `Role updated to ${newRole}.`,
        });
    } catch (error) {
        console.error("Error in updating user's role:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const deleteUser = async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findByIdAndDelete(id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }
        res.status(200).json({ success: true, message: "User deleted successfully." });
    } catch (error) {
        console.error("Error deleting user:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateUserStatus = async (req, res) => {
    try {
        const { id } = req.params;
        const { status } = req.body;

        if (!['active', 'inactive', 'suspended'].includes(status)) {
            return res.status(400).json({
                message: "Invalid status. Must be 'active', 'inactive', or 'suspended'."
            });
        }

        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        user.status = status;
        user.lastActive = new Date();
        await user.save();

        // TODO(notifications): user + admin status-change notifications (orders/users later)
        // const adminId = req.user.id; ...

        res.status(200).json({
            success: true,
            message: `User status updated to ${status}.`,
            user: {
                ...user._doc,
                password: undefined
            }
        });
    } catch (error) {
        console.error("Error in updating user's status:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

// Update user's last active timestamp
const forgotPassword = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON with Content-Type: application/json.",
            });
        }

        const email = normalizeEmail(req.body.email);
        if (!email) {
            return res.status(400).json({ message: "Email is required." });
        }

        const user = await User.findOne({ email }).select(
            "+resetPasswordToken +resetPasswordExpires"
        );

        if (user && user.status !== "suspended") {
            const rawToken = generateResetToken();
            user.resetPasswordToken = hashResetToken(rawToken);
            user.resetPasswordExpires = new Date(Date.now() + RESET_TOKEN_TTL_MS);
            await user.save();

            try {
                await sendPasswordResetEmail({ to: user.email, token: rawToken });
            } catch (mailErr) {
                console.error("Password reset email failed:", mailErr);
                user.resetPasswordToken = undefined;
                user.resetPasswordExpires = undefined;
                await user.save();
                return res.status(503).json({
                    message:
                        "We could not send the reset email. Try again later or contact support.",
                });
            }
        }

        res.status(200).json({
            success: true,
            message: FORGOT_PASSWORD_MESSAGE,
        });
    } catch (error) {
        console.error("Error in forgot password:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const resetPassword = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON with Content-Type: application/json.",
            });
        }

        const { token, password } = req.body;
        const rawToken = String(token || "").trim();
        if (!rawToken) {
            return res.status(400).json({ message: "Reset token is required." });
        }
        if (!password || String(password).length < PASSWORD_MIN) {
            return res.status(400).json({
                message: `Password must be at least ${PASSWORD_MIN} characters.`,
            });
        }

        const hashed = hashResetToken(rawToken);
        const user = await User.findOne({
            resetPasswordToken: hashed,
            resetPasswordExpires: { $gt: new Date() },
        }).select("+resetPasswordToken +resetPasswordExpires");

        if (!user) {
            return res.status(400).json({
                message: "This reset link is invalid or has expired.",
            });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(password, salt);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        res.status(200).json({
            success: true,
            message: "Password updated. You can sign in with your new password.",
        });
    } catch (error) {
        console.error("Error in reset password:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const changePassword = async (req, res) => {
    try {
        if (!req.body || typeof req.body !== "object") {
            return res.status(400).json({
                message:
                    "Request body is missing. Send JSON with Content-Type: application/json.",
            });
        }

        const { currentPassword, newPassword } = req.body;
        if (!currentPassword || !newPassword) {
            return res.status(400).json({
                message: "Current password and new password are required.",
            });
        }
        if (String(newPassword).length < PASSWORD_MIN) {
            return res.status(400).json({
                message: `New password must be at least ${PASSWORD_MIN} characters.`,
            });
        }
        if (currentPassword === newPassword) {
            return res.status(400).json({
                message: "New password must be different from the current one.",
            });
        }

        const user = await User.findById(req.user._id);
        if (!user) {
            return res.status(404).json({ message: "User not found." });
        }

        const matches = await bcrypt.compare(
            String(currentPassword),
            user.password
        );
        if (!matches) {
            return res.status(400).json({
                message: "Current password is incorrect.",
            });
        }

        const salt = await bcrypt.genSalt(10);
        user.password = await bcrypt.hash(String(newPassword), salt);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpires = undefined;
        await user.save();

        res.status(200).json({
            success: true,
            message: "Password updated successfully.",
        });
    } catch (error) {
        console.error("Error in change password:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

const updateLastActive = async (req, res) => {
    try {
        const userId = req.user.id;
        await User.findByIdAndUpdate(userId, { lastActive: new Date() });
        res.status(200).json({ success: true, message: "Last active updated." });
    } catch (error) {
        console.error("Error updating last active:", error);
        res.status(500).json({ message: "Internal server error" });
    }
};

module.exports = {
    signup,
    login,
    logout,
    getCurrentUser,
    getAllUsers,
    updateUserRole,
    deleteUser,
    updateUserStatus,
    updateLastActive,
    forgotPassword,
    resetPassword,
    changePassword,
};
