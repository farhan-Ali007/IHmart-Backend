const { sendEmail } = require("./sendEmail");

const { getFromName } = require("./mailEnv");

const appName = () => getFromName() || "IH Mart";

const buildResetUrl = (token) => {
    const base =
        process.env.FRONTEND_URL ||
        process.env.CLIENT_URL ||
        "http://localhost:3000";
    const trimmed = base.replace(/\/$/, "");
    return `${trimmed}/reset-password?token=${encodeURIComponent(token)}`;
};

const sendPasswordResetEmail = async ({ to, token }) => {
    const resetUrl = buildResetUrl(token);
    const name = appName();
    const subject = `Reset your ${name} password`;
    const text = [
        `You requested a password reset for your ${name} account.`,
        "",
        `Reset your password (link expires in 1 hour):`,
        resetUrl,
        "",
        "If you did not request this, you can ignore this email.",
    ].join("\n");

    const html = `
      <p>You requested a password reset for your <strong>${name}</strong> account.</p>
      <p><a href="${resetUrl}">Reset your password</a> (link expires in 1 hour).</p>
      <p style="color:#666;font-size:13px;">If you did not request this, you can ignore this email.</p>
    `;

    return sendEmail({ to, subject, text, html });
};

module.exports = { sendPasswordResetEmail, buildResetUrl };