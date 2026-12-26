import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { FillReport } from "./fill";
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

function describeButton({ button, filled, clicked }: FillReport): string {
  if (button === undefined) return "none";
  const name = button ? `"${button}"` : "no text";
  if (clicked) return `${name}, clicked`;
  return filled ? `${name}, not clickable` : `${name}, not clicked`;
}

function Report({ report }: { report: FillReport }) {
  if (!report.input) return <p>No code field found on this page.</p>;
  return (
    <ul>
      <li>
        Input: {report.input}
        {report.input === "split" && `, ${report.boxes} boxes`}
      </li>
      <li>Hints: {report.hints ? "found" : "none"}</li>
      <li>Filled: {report.filled ? "yes" : "no"}</li>
      <li>Verify button: {describeButton(report)}</li>
    </ul>
  );
}

function Run({ progress }: { progress: Progress }) {
  const { domain, status, codes, report, error } = progress;
  return (
    <>
      {domain && <p>Domain: {domain}</p>}
      {status && <p role="status">{status}</p>}
      {codes.length > 0 && (
        <ul aria-label="Codes, in the order they are tried">
          {codes.map((code, index) => (
            <li key={index}>{code}</li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
      {report && <Report report={report} />}
    </>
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

  if (enabled === undefined) return null;
  return (
    <>
      <label>
        <input
          type="checkbox"
          role="switch"
          checked={enabled}
          onChange={(event) =>
            send({ type: "setEnabled", enabled: event.target.checked })
          }
        />
        {enabled ? "On" : "Off"}
      </label>
      {enabled && progress && <Run progress={progress} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
