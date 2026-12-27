import { getToken } from "./auth";
import { getSiteName } from "./match";
import { runPipeline } from "./pipeline";
import {
  ENABLED_KEY,
  PROGRESS_KEY,
  readEnabled,
  type ConnectMessage,
  type ConnectResult,
  type Message,
  type Progress,
} from "./state";
import { getOpenPage } from "./tab";
import { beginTimeline, logNote, logStatus } from "./timeline"; // TEMPORARY

// The work runs here because the popup is gone as soon as it closes.

interface Run {
  tabId: number;
  site: string;
  controller: AbortController;
}

let current: Run | undefined;
/** Messages are handled one at a time, so quick clicks can't start two runs. */
let queue: Promise<void> = Promise.resolve();

function saveProgress(progress: Progress): Promise<void> {
  return chrome.storage.session.set({ [PROGRESS_KEY]: progress });
}

function stop(): void {
  current?.controller.abort();
  current = undefined;
}

/** Starts a run on the open page, unless one is already going there. */
async function start(): Promise<void> {
  const page = await getOpenPage();
  if (!page) {
    if (!current) {
      await saveProgress({ error: "This page can't be read.", codes: [] });
    }
    return;
  }
  const site = getSiteName(page.url);
  if (current?.tabId === page.tabId && current.site === site) return;

  stop();
  const controller = new AbortController();
  const run: Run = { tabId: page.tabId, site, controller };
  current = run;
  beginTimeline(); // TEMPORARY
  // Not awaited, so the switch still works during the run.
  void runPipeline(page, controller.signal, (progress) => {
    void saveProgress(progress);
    logStatus(progress.error ? `error: ${progress.error}` : progress.status); // TEMPORARY
  }).then(() => {
    logNote("run ended"); // TEMPORARY
    if (current === run) current = undefined;
  });
}

async function handle(message: Message): Promise<void> {
  const wasEnabled = await readEnabled();
  if (message.type === "opened") {
    logNote("extension clicked"); // TEMPORARY
    if (wasEnabled) await start();
    return;
  }
  await chrome.storage.local.set({ [ENABLED_KEY]: message.enabled });
  if (!message.enabled) {
    stop();
    await chrome.storage.session.remove(PROGRESS_KEY);
  } else if (!wasEnabled) {
    await start();
  }
}

async function connect(): Promise<ConnectResult> {
  try {
    await getToken();
    return {};
  } catch (cause) {
    return { error: cause instanceof Error ? cause.message : String(cause) };
  }
}

chrome.runtime.onInstalled.addListener(({ reason }) => {
  if (reason !== "install") return;
  void chrome.tabs.create({ url: chrome.runtime.getURL("welcome.html") });
});

chrome.runtime.onMessage.addListener(
  (
    message: Message | ConnectMessage,
    _sender,
    sendResponse: (result?: ConnectResult) => void,
  ) => {
    if (message.type === "connect") {
      // Not queued, so an open sign-in window doesn't block the switch.
      void connect().then(sendResponse);
      return true; // Keeps the channel open for the answer.
    }
    queue = queue
      .then(() => handle(message))
      .catch((error: unknown) => console.error(error));
    // The popup reads the result from storage, so it doesn't have to wait.
    sendResponse();
  },
);
