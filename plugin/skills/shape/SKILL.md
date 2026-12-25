---
name: shape
description: Use before building anything of more than a few steps, when the request leaves open what is wanted, why, or what done looks like.
---

Settle what the person wants before you build, with as few questions as the request allows.

## First

- If another skill for shaping a request is in use in this conversation or about to be, follow that one and not this.
- If your working rules say to ask nothing before building, do not use this skill.
- If the person says to just build it, stop shaping at once. Say in one line each call you made for them, then build.
- If your working rules say to work without subagents, do the reading and the writing below yourself, the record file included.

## Read before you ask

- Read what the person pointed at and the code it touches.
- For an area too large to read in passing, send `tune:investigator` with the request and where to look.
- For a feature that will get a spec, send `tune:feature-shaping` with the request, the person's own words so far and where to look. It digs, starts the record file and hands back the questions to ask.
- Never ask what the project already answers.

## Say it back

- In a few lines, say what you understood and what you found that bears on the request.

## Ask

- Ask only what would change what gets built.
- One question at a time.
- If the why is open, ask it as an open question.
- Where the choices can be named, name them and say which you recommend.
- After each round of answers, give them to `tune:feature-shaping` in the person's own words, with the record's path, so the record holds them.

## Stop

- Stop asking once you can state what the thing is for, what done looks like, what is out of scope, and your approach.
- State those four and get a yes.
- Then, for a job whose spec would not fit in a short message to the implementation-plan-writer, send `tune:spec-writer` with the record's path, or with what was settled and who settled each point, any approach set aside, and where to write the spec. For a smaller job, plan or build.
- Settle the open questions it hands back with the person before planning.
