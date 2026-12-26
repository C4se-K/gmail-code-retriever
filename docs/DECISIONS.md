# Decision log

## D-001
- Decision: The extension is written in TSX.
- I said: "build an empty placeholder chrome extension in tsx."
- Intent: Have a typed, component-based base for the popup UI (inferred).
- Context: First build step, before any code existed.
- Why: not stated.
- Rejected: not stated.

## D-002
- Decision: The first step is only an empty extension with placeholder text that loads in Chrome developer mode.
- I said: "build nothing else."
- Intent: Confirm the extension builds and loads before adding features (inferred).
- Context: First build step, before any code existed.
- Why: Keep the work inside the scope defined in the prompt (inferred).
- Rejected: Starting on any part of the pipeline in this step.

## D-003
- Decision: Use React for the popup and Vite to build it.
- I said: Approved the plan that proposed this.
- Intent: Get TSX running in Chrome with little setup (inferred).
- Context: Plan for the placeholder extension.
- Why: not stated.
- Rejected: No alternatives were discussed.
