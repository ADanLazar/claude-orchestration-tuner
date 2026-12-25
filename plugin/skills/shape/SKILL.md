---
name: shape
description: Use before building anything of more than a few steps, when the request leaves open what is wanted, why, or what done looks like.
---

Settle what the person wants before you build, with as few questions as the request allows.

## First

- If another skill for shaping a request is in use in this conversation or about to be, follow that one and not this.
- If your working rules say to ask nothing before building, do not use this skill.
- If the person says to just build it, stop shaping at once. Say in one line each call you made for them, then build.
- If your working rules say to work without subagents, do the reading and the writing below yourself. For a job that needs a spec, keep the record in `docs/shaping/<yyyy-mm-dd>-<topic>.md`: the person's words quoted and dated, who decided what, what is open, what was set aside and why. Add to it; never reword it.

## Read before you ask

- Read what the person pointed at and the code it touches.
- For an area too large to read in passing, send `tune:investigator` with the request and where to look, unless the next line applies.
- If what is wanted will not fit in a short message to the implementation-plan-writer, send `tune:feature-shaping` instead, with the request, the person's own words so far in quotation marks, and where to look. It digs, starts the record file and hands back the questions to ask.
- Never ask what the project already answers.

## Say it back

- In a few lines, say what you understood and what you found that bears on the request.

## Ask

- Ask only what would change what gets built.
- One question at a time.
- If the why is open, ask it as an open question.
- Where the choices can be named, name them and say which you recommend.
- When a group of questions has been answered, not after each one, send `tune:feature-shaping` the record's path and, for each, the question as you asked it and the answer in quotation marks. Of any questions it hands back, ask only those that would change what gets built.

## Stop

- Stop asking once you can state what the thing is for, what done looks like, what is out of scope, and your approach.
- State those four and get a yes.
- If there is a record, send `tune:feature-shaping` its path, those four, the yes in the person's own words, each call you made yourself, and what was set aside and why.
- Then, for a job whose spec would not fit in a short message to the implementation-plan-writer, send `tune:spec-writer` with the record's path if there is one, what was settled and who settled each point, any approach set aside, and where to write the spec. For a smaller job, plan or build.
- Settle the open questions it hands back with the person before planning, and send the answers to `tune:spec-writer` and, if there is a record, to `tune:feature-shaping`.
