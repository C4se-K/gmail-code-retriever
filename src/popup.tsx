import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import type { FillReport } from "./fill";
import { getSiteName, type QueuedCode } from "./match";
import { findCodes, tryCodes } from "./pipeline";
import { readPageUrl } from "./tab";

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
  const [domain, setDomain] = useState<string>();
  const [status, setStatus] = useState<string>();
  const [found, setFound] = useState<QueuedCode[]>([]);
  const [error, setError] = useState<string>();
  const [report, setReport] = useState<FillReport>();

  async function search() {
    const pageUrl = await readPageUrl();
    if (!pageUrl) {
      setStatus("This page can't be read.");
      return;
    }
    setDomain(getSiteName(pageUrl));

    setStatus("Searching emails…");
    const results = await findCodes(pageUrl);
    setFound(results);
    if (results.length === 0) {
      setStatus("No code in the last 10 minutes.");
      return;
    }

    setStatus("Trying codes…");
    const { accepted, report } = await tryCodes(
      results.map((result) => result.code),
    );
    setReport(report);
    setStatus(accepted ? `Accepted: ${accepted}` : "None of the codes worked.");
  }

  // Once, when the popup opens.
  useEffect(() => {
    search().catch((cause) => {
      setStatus(undefined);
      setError(cause instanceof Error ? cause.message : String(cause));
    });
  }, []);

  return (
    <>
      {domain && <p>Domain: {domain}</p>}
      {status && <p role="status">{status}</p>}
      {found.length > 0 && (
        <ul aria-label="Codes, in the order they are tried">
          {found.map((result, index) => (
            <li key={index}>{result.code}</li>
          ))}
        </ul>
      )}
      {error && <p role="alert">{error}</p>}
      {report && <Report report={report} />}
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
