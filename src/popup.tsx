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

function Code({ code }: { code: string }) {
  const [label, setLabel] = useState("Copy");

  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setLabel("Copied");
    } catch {
      setLabel("Copy failed");
    }
  }

  return (
    <div className="code">
      <output>{code}</output>
      <button type="button" onClick={() => void copy()}>
        {label}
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
          fill="#fbbc04"
          stroke="#fbbc04"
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
