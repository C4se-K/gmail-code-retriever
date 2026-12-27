import type { FillReport } from "./fill";
import type { Progress } from "./state";

// Not used at the moment, so it isn't part of the build. Kept for later: shows
// everything that is known about a run, for checking what the extension did.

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

export function Readout({ progress }: { progress: Progress }) {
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
