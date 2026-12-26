

# project instructions

## rules

- i dont want you to work beyond the scope that i define inside each prompt for you.
- when the scope is ambiguous, ask instead of assuming.
- if something outside the scope seems needed, tell me and ask. dont build it.
- never put passwords, tokens, verification codes or personal data in the log.
- do not edit CLAUDE.md

### stack
- chrome extension. typescript.
- no backend. everything runs in the extension.

## project overview

i want to create an extension that retrieves the email verification code automatically. i find that clicking into email, waiting for the email to come, usually by clicking the refresh button, is tedious. if the extension can do that for me, that would be nice.

the goal is to not have to switch tabs. im fine with gmail.

### pipeline

1. you have an extension. one click is acceptable. clicking on the extension itself is the go. the extension pops up, the code appears in that. not as a separate pop up. for such a small action, having to click the extension twice, one to open, one to press go, felt awkward. the extension automatically checks what webpage you are on.
2. the time i click the extension is the start time. the extension cant see me click send code, since it isnt on the page until i click it.
3. it calls google's api and retrieves all the emails from around 1-2 minutes before i clicked the extension. i usually click send code first, then the extension, so it has to look back that far. collecting more has no bad effect given archiving. the email might not be there yet. so it must either poll, or wait. polling is the safe option here at the moment. make it an exponential backoff. with a hard limit. it should attempt for around 10 seconds. then give up. it can be shorter or longer, this can be optimized.
4. it goes through each one and does a likely keyword match or a % match. to find the one.
5. does few checks to confirm that its a code.
6. fills in the code automatically and clicks verify for the user. there simply can be sets of rules for predicted types of boxes. there should actually be two actions here. one, in the extension, a copy pasteable version of the code for the case that something fails. one, an autofill that we expect to be the default function. it should click regardless, assuming that the confidence is good enough. to be changed later. if it fails, thats another problem that can be solved later. we assume it works for now. it should click verify when the confidence is good enough.
7. archiving. then exit.



## Decision log

Keep a log of the decisions I make in `docs/DECISIONS.md`. It records my choices, not yours.

### What counts
Add an entry when I:
- tell you to do something a specific way, or not to do something
- correct something you proposed or did
- pick between options you offered

Skip typo fixes and wording tweaks unless I say they're a rule from now on.
Don't log choices you made on your own. Log them only if I approve or change them.

### When
Write the entry as soon as the decision is made, before you continue the task,
so it survives if the session ends.

### What each entry holds
- Decision: one sentence
- I said: my words, quoted, if short
- You had: what you proposed or did (corrections only)
- Intent: what I was trying to achieve
- Context: what we were working on at that moment (feature, file, step)
- Why: my reason
- Rejected: the alternatives, and why they lost

Never invent my reasons. If I didn't state the intent or the why, write your best
guess and mark it (inferred). If you can't infer it, write: not stated.

### Rules
- Number entries D-001, D-002, and so on. Add new ones at the bottom.
- Never edit or delete old entries. If I reverse a decision, add a new entry that
  says "Reverses D-00X". The one exception: if I correct an (inferred) line, fix it in place.
- Never put passwords, tokens, codes or personal data in the log.
- Commit messages say why the change was made, and cite the decision number when one applies.
