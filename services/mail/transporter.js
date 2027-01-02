const nodemailer = require("nodemailer");
const {
    getSmtpHost,
    getSmtpUser,
    getSmtpPass,
    getSmtpPort,
    isSmtpConfigured,
} = require("./mailEnv");

let cached = null;

const getMailMode = () => {
    const forced = String(process.env.MAIL_MODE || "").toLowerCase();
    if (forced === "console" || forced === "smtp") return forced;
    return isSmtpConfigured() ? "smtp" : "console";
};

const getTransporter = () => {
    if (cached) return cached;
    if (getMailMode() !== "smtp") return null;

    const port = getSmtpPort();
    cached = nodemailer.createTransport({
        host: getSmtpHost(),
        port,
        secure: port === 465,
        auth: {
            user: getSmtpUser(),
            pass: getSmtpPass(),
        },
    });
    return cached;
};

module.exports = { getTransporter, getMailMode, isSmtpConfigured };