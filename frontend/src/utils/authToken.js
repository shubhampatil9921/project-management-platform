// The JWT access token lives in localStorage so a page refresh keeps the user signed in.
const KEY = 'pm_access_token';

export const getAccessToken = () => {
  try { return localStorage.getItem(KEY); } catch { return null; }
};
export const setAccessToken = (token) => {
  try { localStorage.setItem(KEY, token); } catch { /* storage unavailable */ }
};
export const clearAccessToken = () => {
  try { localStorage.removeItem(KEY); } catch { /* storage unavailable */ }
};
