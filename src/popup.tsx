import { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import { fetchRecentEmails } from "./gmail";

const ONE_DAY_SECONDS = 24 * 60 * 60;

function Popup() {
  const [status, setStatus] = useState("Loading…");

  useEffect(() => {
    fetchRecentEmails(ONE_DAY_SECONDS)
      .then((emails) => setStatus(`Emails in the last day: ${emails.length}`))
      .catch((error: unknown) =>
        setStatus(error instanceof Error ? error.message : String(error)),
      );
  }, []);

  return <p>{status}</p>;
}

createRoot(document.getElementById("root")!).render(<Popup />);
