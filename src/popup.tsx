import { useState, type FormEvent } from "react";
import { createRoot } from "react-dom/client";
import { fillCode, type FillReport } from "./fill";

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
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [report, setReport] = useState<FillReport>();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setError(undefined);
    setReport(undefined);
    const trimmed = code.trim();
    if (!/^\d{4,8}$/.test(trimmed)) {
      setError("Enter a code of 4 to 8 digits.");
      return;
    }
    setBusy(true);
    try {
      setReport(await fillCode(trimmed));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <form onSubmit={handleSubmit}>
        <input
          aria-label="Code"
          placeholder="Paste code"
          autoComplete="off"
          autoFocus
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
