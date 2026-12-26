import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { check } from "./check";
import { fetchRecentEmails } from "./gmail";

const ONE_DAY_SECONDS = 24 * 60 * 60;
/** Fake values, until the real ones are read from the page. */
const TEST_CODE_LENGTH = 6;
const TEST_DOMAIN = "https://example.com";

function Popup() {
  const [status, setStatus] = useState("Loading…");

  useEffect(() => {
    fetchRecentEmails(ONE_DAY_SECONDS)
      .then((emails) =>
        setStatus(check(emails, TEST_CODE_LENGTH, TEST_DOMAIN)),
      )
      .catch((error: unknown) =>
        setStatus(error instanceof Error ? error.message : String(error)),
      );
  }, []);

  return <p>{status}</p>;
}

createRoot(document.getElementById("root")!).render(<Popup />);
