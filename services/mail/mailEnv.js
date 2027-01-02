/** Supports EMAIL_* (legacy) and SMTP_* / MAIL_* env names. */
const first = (...keys) => {
    for (const key of keys) {
        const v = process.env[key];
        if (v != null && String(v).trim() !== "") return String(v).trim();
    }
    return "";
};

const getSmtpHost = () => first("EMAIL_HOST", "SMTP_HOST");
const getSmtpUser = () => first("EMAIL_USER", "SMTP_USER");
const getSmtpPass = () =>
    first("EMAIL_PASSWORD", "EMAIL_PASS", "SMTP_PASS", "SMTP_PASSWORD");
const getSmtpPort = () => Number(first("EMAIL_PORT", "SMTP_PORT") || 587);

const getFromEmail = () =>
    first("EMAIL_FROM", "MAIL_FROM", "EMAIL_USER", "SMTP_USER");

const getFromName = () =>
    first("EMAIL_FROM_NAME", "STORE_NAME", "MAIL_FROM_NAME");

const getFromAddress = () => {
    const email = getFromEmail();
    const name = getFromName();
    if (name && email) return `"${name.replace(/"/g, "'")}" <${email}>`;
    return email || "no-reply@ihmart.local";
};

const isSmtpConfigured = () =>
    Boolean(getSmtpHost() && getSmtpUser() && getSmtpPass());

module.exports = {
    getSmtpHost,
    getSmtpUser,
    getSmtpPass,
    getSmtpPort,
    getFromAddress,
    getFromName,
    isSmtpConfigured,
};