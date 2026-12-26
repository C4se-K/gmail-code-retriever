import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { check, type CheckResult } from "./check";
import { fetchRecentEmails } from "./gmail";

const SCAN_RANGE_SECONDS = 3 * 24 * 60 * 60;
/** Fake values, until the real ones are read from the page. */
const TEST_CODE_LENGTH = 6;
const TEST_DOMAIN = "https://example.com";

function Popup() {
  const [status, setStatus] = useState("Loading…");
  const [results, setResults] = useState<CheckResult[]>([]);

  useEffect(() => {
    fetchRecentEmails(SCAN_RANGE_SECONDS)
      .then((emails) => {
        setResults(check(emails, TEST_CODE_LENGTH, TEST_DOMAIN));
        setStatus(`Emails: ${emails.length}`);
      })
      .catch((error: unknown) =>
        setStatus(error instanceof Error ? error.message : String(error)),
      );
  }, []);

  return (
    <>
      <p>{status}</p>
      <ul>
        {results.map(({ sender, code }, index) => (
          <li key={index}>
            {sender.email}: {code ?? "no code found"}
          </li>
        ))}
      </ul>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Popup />);
