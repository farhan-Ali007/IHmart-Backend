const { getTransporter, getMailMode } = require("./transporter");
const { getFromAddress } = require("./mailEnv");

/**
 * @param {{ to: string, subject: string, text: string, html?: string }} opts
 */
const sendEmail = async ({ to, subject, text, html }) => {
    const mode = getMailMode();

    if (mode === "console") {
        console.log("\n--- Email (console mode) ---");
        console.log("To:", to);
        console.log("Subject:", subject);
        console.log(text);
        console.log("----------------------------\n");
        return { ok: true, mode: "console" };
    }

    const transporter = getTransporter();
    if (!transporter) {
        console.warn("SMTP not configured; falling back to console log.");
        console.log("\n--- Email (fallback) ---\n", text, "\n------------------------\n");
        return { ok: true, mode: "console" };
    }

    await transporter.sendMail({
        from: getFromAddress(),
        to,
        subject,
        text,
        html: html || text.replace(/\n/g, "<br>"),
    });
    return { ok: true, mode: "smtp" };
};

module.exports = { sendEmail, getFromAddress };