// "Sign in with Google": gets a short-lived access token for ONE permission, the hidden app folder in the user's own Drive.
// The token lapses after about an hour. It is kept for this browser tab only (sessionStorage), so a refresh does not sign you out;
// closing the tab or signing out removes it. It can only reach Compass's own hidden folder, nothing else in the Drive.
// CLIENT_ID is public by design (it only says which app is asking). There is no secret in this app.
const CLIENT_ID = '610517884180-qvsulrkgevslpf4v5quv2soctpeh3jen.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const KEY = 'compass.token';
let token = null, tokenExp = 0;
try {
  const kept = JSON.parse(sessionStorage.getItem(KEY));
  if (kept && typeof kept.token === 'string' && kept.exp > Date.now()) { token = kept.token; tokenExp = kept.exp; } else sessionStorage.removeItem(KEY);
} catch { /* no storage: the token lives as long as the page */ }
function keep(t, exp) { token = t; tokenExp = exp; try { sessionStorage.setItem(KEY, JSON.stringify({ token, exp })); } catch { /* as above */ } }

export const accessToken = () => token;
export const hasLiveToken = () => !!token && Date.now() < tokenExp;
export function forgetToken() { token = null; tokenExp = 0; try { sessionStorage.removeItem(KEY); } catch { /* as above */ } }
export function revokeToken() {
  const old = token;                 // after a refresh Google's script may not be loaded yet
  if (old) loadGoogleScript().then(() => google.accounts.oauth2.revoke(old, () => {})).catch(() => {});
  forgetToken();
}

// Google's script is loaded only when you use sync.
function loadGoogleScript() {
  if (window.google && google.accounts && google.accounts.oauth2) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client'; s.async = true;
    s.onload = resolve; s.onerror = () => reject(new Error('Could not load Google sign-in (offline or blocked).'));
    document.head.append(s);
  });
}
// prompt: '' = ask if needed, 'none' = silent (works only if already signed in)
export async function requestToken(prompt) {
  await loadGoogleScript();
  return new Promise((resolve, reject) => {
    const c = google.accounts.oauth2.initTokenClient({
      client_id: CLIENT_ID, scope: SCOPE,
      callback: (r) => { if (r.error) return reject(new Error(r.error)); keep(r.access_token, Date.now() + (r.expires_in - 60) * 1000); resolve(); },
      error_callback: (e) => reject(new Error(e.type || 'cancelled')),
    });
    c.requestAccessToken({ prompt });
  });
}
