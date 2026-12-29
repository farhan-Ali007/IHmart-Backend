const jwt = require('jsonwebtoken');
const User = require('../models/authModel');
const dotenv = require('dotenv');
dotenv.config();

const JWT_SECRET = process.env.JWT_SECRET;

/** Cookie (browser + Next.js) or Authorization: Bearer (Postman, Requestly). */
const getTokenFromRequest = (req) => {
    if (req.cookies?.token) {
        return req.cookies.token;
    }
    const authHeader = req.headers.authorization;
    if (authHeader?.startsWith("Bearer ")) {
        return authHeader.slice(7).trim();
    }
    return null;
};

const isAuthorized = async (req, res, next) => {
    const token = getTokenFromRequest(req);
    if (!token) {
        return res.status(401).json({
            message:
                "Access denied. No token provided. Use the login cookie or Authorization: Bearer <token>.",
        });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        const userId = decoded.userId;
        const user = await User.findById(userId).exec();
        if (!user) {
            return res.status(404).json({ message: 'User not found.' });
        }
        req.user = user;
        next();
    } catch (error) {
        console.log("Error in isAuthorized middleware: ", error);
        res.status(400).json({ message: 'Invalid token.' });
    }
};

const isAdmin = async (req, res, next) => {
    if (req && req.user?.role === "admin") {
        next()
    } else {
        res.status(403).json({ message: "Access denied. You are not the admin" })
    }
};

/** Sets req.user when a valid token is present; continues as guest otherwise. */
const optionalAuth = async (req, res, next) => {
    const token = getTokenFromRequest(req);
    if (!token) {
        return next();
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        const user = await User.findById(decoded.userId).exec();
        if (user) {
            req.user = user;
        }
    } catch (error) {
        console.log("optionalAuth: invalid token ignored", error.message);
    }
    next();
};

module.exports = { isAuthorized, isAdmin, optionalAuth };
