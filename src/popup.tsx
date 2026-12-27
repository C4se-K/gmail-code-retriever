import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  ENABLED_KEY,
  PROGRESS_KEY,
  readEnabled,
  readProgress,
  type Message,
  type Progress,
} from "./state";

function send(message: Message): void {
  void chrome.runtime.sendMessage(message);
}

function Spinner() {
  return <div className="spinner" role="status" aria-label="Looking for a code" />;
}

type CopyState = "idle" | "copied" | "failed";

const COPY_LABELS: Record<CopyState, string> = {
  idle: "Copy code",
  copied: "Copied",
  failed: "Copy failed",
};

function CopyIcon({ state }: { state: CopyState }) {
  return (
    <svg className={state} width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      {state === "idle" && (
        <>
          <rect x="10" y="2" width="12" height="12" rx="2" />
          {/* The square behind it, ending just before the one in front. */}
          <path d="M6 10H4a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h8a2 2 0 0 0 2-2v-2" />
        </>
      )}
      {state === "copied" && <path d="M4 13l5 5L20 6" />}
      {state === "failed" && <path d="M5 5l14 14M19 5 5 19" />}
    </svg>
  );
}

function Code({ code }: { code: string }) {
  const [state, setState] = useState<CopyState>("idle");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setState("copied");
    } catch {
      setState("failed");
    }
  }

  return (
    <div className="code">
      <output>{code}</output>
      <button
        type="button"
        aria-label={COPY_LABELS[state]}
        onClick={() => void copy()}
      >
        <CopyIcon state={state} />
      </button>
    </div>
  );
}

function Warning({ text }: { text: string }) {
  return (
    <p className="warning" role="alert">
      <svg width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
        <path
          d="M12 3 22 20H2Z"
          fill="var(--warning)"
          stroke="var(--warning)"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M12 9v5M12 17v.01" stroke="#202124" strokeWidth="2" strokeLinecap="round" />
      </svg>
      <span>{text}</span>
    </p>
  );
}

/** `progress` is undefined until the run has started. */
function Run({ progress = { codes: [] } }: { progress?: Progress }) {
  const { code, error, timedOut } = progress;
  const isWorking = code === undefined && !error && !timedOut;
  return (
    <div className="run">
      {isWorking && <Spinner />}
      {/* The key resets the button when a newer code takes over. */}
      {code !== undefined && <Code key={code} code={code} />}
      {error && <Warning text={error} />}
      {timedOut && code === undefined && <Warning text="Failed to find code" />}
    </div>
  );
}

function Popup() {
  /** Undefined until it is loaded. */
  const [enabled, setEnabled] = useState<boolean>();
  const [progress, setProgress] = useState<Progress>();

  useEffect(() => {
    function handleChange(
      changes: Record<string, chrome.storage.StorageChange>,
    ) {
      if (ENABLED_KEY in changes) {
        setEnabled(changes[ENABLED_KEY].newValue !== false);
      }
      if (PROGRESS_KEY in changes) {
        setProgress(changes[PROGRESS_KEY].newValue as Progress | undefined);
      }
    }
    chrome.storage.onChanged.addListener(handleChange);

    void (async () => {
      setEnabled(await readEnabled());
      setProgress(await readProgress());
      // Last, so what was loaded can't replace the new run's progress.
      send({ type: "opened" });
    })();
    return () => chrome.storage.onChanged.removeListener(handleChange);
  }, []);

  function handleSwitch(isOn: boolean) {
    // Set here too, so the slider moves without waiting for the background.
    setEnabled(isOn);
    send({ type: "setEnabled", enabled: isOn });
  }

  if (enabled === undefined) return null;
  return (
    <>
      <label className="switch">
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          onChange={(event) => handleSwitch(event.target.checked)}
        />
        {enabled ? "On" : "Off"}
      </label>
      {enabled && <Run progress={progress} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
