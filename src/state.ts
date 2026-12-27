import type { FillReport } from "./fill";

// Shared by the background script, which does the work, and the popup, which
// shows it.

/** Sent by the popup. The answer is what gets saved below. */
export type Message =
  | { type: "opened" }
  | { type: "setEnabled"; enabled: boolean };

/** Sent by the welcome page, to sign in to Google. */
export interface ConnectMessage {
  type: "connect";
}

export interface ConnectResult {
  /** Undefined if signing in worked. */
  error?: string;
}

/** What is known about a run. The popup shows only some of it. */
export interface Progress {
  domain?: string;
  status?: string;
  /** In the order they are tried. */
  codes: string[];
  /** The code this run is using. Unlike `codes`, never an already used one. */
  code?: string;
  /** What happened on the page with the last code tried. */
  report?: FillReport;
  error?: string;
  /** Whether the run ended because no code was accepted in time. */
  timedOut?: boolean;
}

/** In `chrome.storage.local`, so it survives a browser restart. */
export const ENABLED_KEY = "enabled";
/** In `chrome.storage.session`, so codes are never written to disk. */
export const PROGRESS_KEY = "progress";

/** On until it is turned off for the first time. */
export async function readEnabled(): Promise<boolean> {
  const items = await chrome.storage.local.get(ENABLED_KEY);
  return items[ENABLED_KEY] !== false;
}

export async function readProgress(): Promise<Progress | undefined> {
  const items = await chrome.storage.session.get(PROGRESS_KEY);
  return items[PROGRESS_KEY] as Progress | undefined;
}
