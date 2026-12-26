import { GMAIL_SCOPE, GOOGLE_CLIENT_ID } from "./config";

// Only for the background script. The popup closes when the sign-in window
// opens, which would lose the result.

interface StoredToken {
  value: string;
  /** Epoch milliseconds. */
  expiresAt: number;
}

const TOKEN_KEY = "googleToken";
/** Renew early, so a token doesn't expire partway through a fetch. */
const EXPIRY_MARGIN_MS = 60_000;

let pendingSignIn: Promise<string> | undefined;

async function signIn(interactive: boolean): Promise<string> {
  const state = crypto.randomUUID();
  const params = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID,
    redirect_uri: chrome.identity.getRedirectURL(),
    response_type: "token",
    scope: GMAIL_SCOPE,
    state,
  });
  if (!interactive) params.set("prompt", "none");

  const redirect = await chrome.identity.launchWebAuthFlow({
    url: `https://accounts.google.com/o/oauth2/v2/auth?${params}`,
    interactive,
  });
  if (!redirect) throw new Error("Google sign-in returned nothing");

  // Google puts the result in the fragment, and some errors in the query.
  const url = new URL(redirect);
  const result = new URLSearchParams(url.hash.slice(1));
  const error = result.get("error") ?? url.searchParams.get("error");
  if (error) throw new Error(`Google sign-in failed: ${error}`);
  if (result.get("state") !== state) {
    throw new Error("Google sign-in failed: state mismatch");
  }
  const value = result.get("access_token");
  if (!value) throw new Error("Google sign-in returned no token");

  const expiresAt = Date.now() + Number(result.get("expires_in") ?? 0) * 1000;
  const stored: StoredToken = { value, expiresAt };
  await chrome.storage.session.set({ [TOKEN_KEY]: stored });
  return value;
}

export async function getToken(): Promise<string> {
  const items = await chrome.storage.session.get(TOKEN_KEY);
  const stored = items[TOKEN_KEY] as StoredToken | undefined;
  if (stored && stored.expiresAt - EXPIRY_MARGIN_MS > Date.now()) {
    return stored.value;
  }
  if (!GOOGLE_CLIENT_ID) {
    throw new Error("The Google client ID is missing. Set it in src/config.ts.");
  }
  // Shared, so clicking again during sign-in doesn't open a second window.
  pendingSignIn ??= signIn(false)
    .catch(() => signIn(true))
    .finally(() => {
      pendingSignIn = undefined;
    });
  return pendingSignIn;
}

/** Makes the next `getToken` sign in again. */
export async function forgetToken(): Promise<void> {
  await chrome.storage.session.remove(TOKEN_KEY);
}
