const CODE_LENGTH = 6;

const settings = document.getElementById("settings");
const form = document.getElementById("form");
const codeText = document.getElementById("code");
const copyButton = document.getElementById("copy");
const result = document.getElementById("result");

let expected = "";

function setting(name) {
  return settings.querySelector(`input[name="${name}"]:checked`).value;
}

function codeInputs() {
  return [...form.querySelectorAll("input")];
}

function enteredCode() {
  return codeInputs()
    .map((input) => input.value)
    .join("");
}

function verify() {
  if (!expected) {
    result.textContent = "Press Test to generate a code first";
  } else if (enteredCode() === expected) {
    result.textContent = "Code accepted";
    // Like a real site, which moves on once the code is accepted.
    form.replaceChildren();
  } else {
    result.textContent = "Wrong code";
  }
}

function createInput(split, hints, index) {
  const input = document.createElement("input");
  input.type = "text";
  input.maxLength = split ? 1 : CODE_LENGTH;
  if (hints) {
    const suffix = split ? `-${index + 1}` : "";
    input.id = `verification-code${suffix}`;
    input.name = `code${suffix}`;
    input.placeholder = split ? "0" : "Enter code";
    input.autocomplete = "one-time-code";
  }
  return input;
}

function drawForm() {
  const split = setting("layout") === "split";
  const hints = setting("hints") === "on";
  form.replaceChildren();
  result.textContent = "";

  if (hints) {
    const label = document.createElement("label");
    label.textContent = "Verification code";
    label.htmlFor = split ? "verification-code-1" : "verification-code";
    form.append(label);
  }
  for (let i = 0; i < (split ? CODE_LENGTH : 1); i++) {
    form.append(createInput(split, hints, i));
  }
  if (setting("submit") === "button") {
    const button = document.createElement("button");
    button.textContent = "Verify";
    form.append(button);
  }
}

form.addEventListener("input", (event) => {
  result.textContent = "";
  // Like real sites, single-digit boxes move on to the next one.
  if (event.target.maxLength === 1 && event.target.value) {
    event.target.nextElementSibling?.focus();
  }
  if (setting("submit") === "auto" && enteredCode().length === CODE_LENGTH) {
    verify();
  }
});

form.addEventListener("submit", (event) => {
  event.preventDefault();
  // Enter also submits, which the page without a button shouldn't react to.
  if (setting("submit") === "button") verify();
});

settings.addEventListener("change", drawForm);

document.getElementById("test").addEventListener("click", () => {
  const [random] = crypto.getRandomValues(new Uint32Array(1));
  expected = String(random % 10 ** CODE_LENGTH).padStart(CODE_LENGTH, "0");
  codeText.textContent = expected;
  copyButton.hidden = false;
  copyButton.textContent = "Copy";
  drawForm();
});

copyButton.addEventListener("click", async () => {
  const code = expected;
  let label = "Copied";
  try {
    await navigator.clipboard.writeText(code);
  } catch {
    label = "Copy failed";
  }
  // Test may have been pressed again in the meantime.
  if (code === expected) copyButton.textContent = label;
});

// Browsers may restore old toggle positions on reload, so read them again.
drawForm();
