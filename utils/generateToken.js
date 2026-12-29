const jwt = require('jsonwebtoken')
const dotenv = require('dotenv')
dotenv.config()

const JWT_SECRET = process.env.JWT_SECRET;
const authCookieOptions = require("./authCookieOptions");

const generateTokenAndSetCookies = (res, userId) => {

    try {
        const token = jwt.sign({ userId }, JWT_SECRET, { expiresIn: "7d" })
        res.cookie('token', token, authCookieOptions())
        return token;
    } catch (error) {
        console.log("Error in generating token", error)
    }
}

module.exports = generateTokenAndSetCookies;