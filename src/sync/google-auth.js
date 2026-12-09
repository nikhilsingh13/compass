// "Sign in with Google": gets a short-lived access token for ONE permission, the hidden app folder in the user's own Drive.
// The token is kept in memory only (never saved), and lapses after about an hour.
// CLIENT_ID is public by design (it only says which app is asking). There is no secret in this app.
const CLIENT_ID = '610517884180-qvsulrkgevslpf4v5quv2soctpeh3jen.apps.googleusercontent.com';
const SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
let token = null, tokenExp = 0;

export const accessToken = () => token;
export const hasLiveToken = () => !!token && Date.now() < tokenExp;
export function forgetToken() { token = null; tokenExp = 0; }
export function revokeToken() {
  if (token && window.google && google.accounts) google.accounts.oauth2.revoke(token, () => {});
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
      callback: (r) => { if (r.error) return reject(new Error(r.error)); token = r.access_token; tokenExp = Date.now() + (r.expires_in - 60) * 1000; resolve(); },
      error_callback: (e) => reject(new Error(e.type || 'cancelled')),
    });
    c.requestAccessToken({ prompt });
  });
}
