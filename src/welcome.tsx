import { useState } from "react";
import { createRoot } from "react-dom/client";
import type { ConnectMessage, ConnectResult } from "./state";

type Status = "idle" | "waiting" | "connected" | "failed";

function Connect() {
  const [status, setStatus] = useState<Status>("idle");
  const [error, setError] = useState<string>();

  async function connect() {
    setStatus("waiting");
    const message: ConnectMessage = { type: "connect" };
    const result: ConnectResult = await chrome.runtime.sendMessage(message);
    setError(result.error);
    setStatus(result.error === undefined ? "connected" : "failed");
  }

  if (status === "connected") {
    return (
      <p className="connect connected" role="status">
        Connected. You can close this page.
      </p>
    );
  }
  return (
    <div className="connect">
      <button
        type="button"
        disabled={status === "waiting"}
        onClick={() => void connect()}
      >
        {status === "failed" ? "Try again" : "Connect Gmail"}
      </button>
      {status === "waiting" && <p role="status">Waiting for Google…</p>}
      {status === "failed" && (
        <p className="failed" role="alert">
          {error}
        </p>
      )}
    </div>
  );
}

function Welcome() {
  return (
    <>
      <h1>Gmail Code Retriever</h1>
      <p>
        Finds the verification code in your Gmail and fills it in, so you don't
        have to leave the page.
      </p>
      <section>
        <h2>1. Connect Gmail</h2>
        <p>
          Google will warn you that it hasn't verified this app. To go on, choose
          Advanced, then the link to continue, and allow access to Gmail.
        </p>
        <Connect />
      </section>
      <section>
        <h2>2. Pin the extension</h2>
        <p>
          Click the puzzle piece in the browser's toolbar, then the pin next to
          Gmail Code Retriever.
        </p>
      </section>
      <section>
        <h2>3. Use it</h2>
        <p>
          When a website sends you a code, click the extension on that page. It
          waits for the email, fills in the code and presses verify.
        </p>
      </section>
      <section>
        <h2>What it does with your email</h2>
        <p>
          It only looks when you click it, at emails from about the last 10
          minutes. Once a website accepts the code, it archives that email. It
          never sends or deletes emails. Everything happens in your browser, and
          your emails go to no one else.
        </p>
      </section>
    </>
  );
}

createRoot(document.getElementById("root")!).render(<Welcome />);
