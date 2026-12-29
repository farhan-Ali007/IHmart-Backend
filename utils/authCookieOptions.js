/** Production: cross-site cookie for separate frontend host. Dev (localhost): lax + no secure. */
const authCookieOptions = () => {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: production ? "None" : "lax",
    secure: production,
    maxAge: 7 * 24 * 60 * 60 * 1000,
  };
};

module.exports = authCookieOptions;