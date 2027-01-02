/** Production: cross-site cookie for separate frontend host. Dev (localhost): lax + no secure. */
const authCookieBase = () => {
  const production = process.env.NODE_ENV === "production";
  return {
    httpOnly: true,
    sameSite: production ? "none" : "lax",
    secure: production,
    path: "/",
  };
};

const authCookieOptions = () => ({
  ...authCookieBase(),
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

/** Match set-cookie flags but omit maxAge (required for reliable clearCookie). */
const authCookieClearOptions = () => authCookieBase();

module.exports = authCookieOptions;
module.exports.authCookieClearOptions = authCookieClearOptions;