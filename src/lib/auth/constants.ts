/** Shared by the proxy (route guard) and the session module. No server-only imports here. */
export const SESSION_COOKIE = process.env.NODE_ENV === "production" ? "__Host-fx_admin_session" : "fx_admin_session";
export const SESSION_TTL_SECONDS = 12 * 60 * 60;
export const LOGIN_PATH = "/agent-admin/login";
