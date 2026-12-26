import { useEffect, useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import type { CheckResult } from "./check";
import { fillCode, type FillReport } from "./fill";
import { findCodes, tryCodes } from "./pipeline";
import { readSenderEmail } from "./sender";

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

function Popup() {
  const [senderEmail, setSenderEmail] = useState("");
  const [status, setStatus] = useState<string>();
  const [found, setFound] = useState<CheckResult[]>([]);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [report, setReport] = useState<FillReport>();

  function clearResults() {
    setStatus(undefined);
    setFound([]);
    setError(undefined);
    setReport(undefined);
  }

  /** Runs one action at a time and shows its error, if any. */
  async function run(action: () => Promise<void>) {
    setBusy(true);
    try {
      await action();
    } catch (cause) {
      setStatus(undefined);
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  function search(address: string) {
    clearResults();
    void run(async () => {
      setStatus("Searching emails…");
      const results = await findCodes(address);
      setFound(results);
      if (results.length === 0) {
        setStatus("No code from this sender in the last 10 minutes.");
        return;
      }
      setStatus("Trying codes…");
      const { accepted, report } = await tryCodes(
        results.map((result) => result.code),
      );
      setReport(report);
      setStatus(accepted ? `Accepted: ${accepted}` : "None of the codes worked.");
    });
  }

  // Once, when the popup opens.
  useEffect(() => {
    void readSenderEmail().then((address) => {
      if (!address) return;
      setSenderEmail(address);
      search(address);
    });
  }, []);

  function handleFind(event: FormEvent) {
    event.preventDefault();
    search(senderEmail);
  }

  function handlePaste(event: FormEvent) {
    event.preventDefault();
    clearResults();
    const trimmed = code.trim();
    if (!/^\d{4,8}$/.test(trimmed)) {
      setError("Enter a code of 4 to 8 digits.");
      return;
    }
    void run(async () => setReport(await fillCode(trimmed)));
  }

  return (
    <>
      <form onSubmit={handleFind}>
        <input
          type="email"
          aria-label="Sender email"
          placeholder="Sender email"
          required
          autoFocus
          value={senderEmail}
          onChange={(event) => setSenderEmail(event.target.value)}
        />
        <button disabled={busy}>Find code</button>
      </form>
      {status && <p role="status">{status}</p>}
      {found.length > 0 && (
        <ul aria-label="Codes, newest first">
          {found.map((result, index) => (
            <li key={index}>{result.code}</li>
          ))}
        </ul>
      )}
      <form onSubmit={handlePaste}>
        <input
          aria-label="Code"
          placeholder="Paste code"
          autoComplete="off"
          value={code}
          onChange={(event) => setCode(event.target.value)}
        />
        <button disabled={busy}>OK</button>
      </form>
      {error && <p role="alert">{error}</p>}
      {report && <Report report={report} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
