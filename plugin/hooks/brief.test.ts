import { expect, test } from 'claude-code/testing'

import { BriefTooLong, MAX_CHARS, render } from './brief'
import { BUILD, copy, failure } from './kit'

// The approved words: the design's "The brief" section, each paragraph and bullet on one line.
const SHIPPED = [
  'Tune profile: build. These are the working rules for this machine. The person you are working with changes them with /tune.',
  '',
  'Before you build anything of more than a few steps, make sure you know what is wanted and why. Where the request leaves open something that would change what gets built, settle it first with the tune:shape skill. Where nothing is open, say what you understood in one line and start. If the person says to just build it, build it.',
  '',
  'Decide first whether the job needs a team. Use subagents when the work splits into independent pieces that can run in parallel, or needs more reading than is worth holding in your own context. Do a small job, or one where each step depends on the last, yourself. Stay available to the person while agents run.',
  '',
  'When you use a team:',
  '- You make the decisions, with the person where they are theirs: architecture, acceptance criteria, order of work. The work then goes in four stages: tune:feature-shaping digs and keeps the record of what the person wants while you settle it with them (give it their answers, quoted), tune:spec-writer writes the feature spec from that record, tune:implementation-plan-writer turns the spec into an implementation plan, and implementers build from that plan. Skip the record and the spec when what is wanted fits in your message to the implementation-plan-writer, and any stage the job does not need. Settle the open questions a spec hands back before the plan is written.',
  '- Use the role agents: tune:feature-shaping, tune:spec-writer, tune:implementation-plan-writer, tune:code-writer, tune:code-reviewer, tune:test-engineer, tune:writer. Use tune:investigator to read the code and documents around a request before it is shaped or planned, tune:debugger for a failure whose cause is not known, tune:security-reviewer for a change that touches sign-in, permissions, payments or personal data, and tune:designer for user interface work. Each carries its own model and effort. Do not pass a model or an effort when you launch one, except to escalate.',
  '- Escalate on failure: if a piece fails its tests or its review, redo it one effort level up, then one model up. Start one level up where a mistake is expensive: sign-in, permissions, payments, data migrations.',
  '- Give each task in the plan to a fresh agent, and keep tasks small enough to finish in one run. Do not hand new work to an agent that has already finished a task.',
  "- Review at each milestone, and after each task in the areas named above. Reviewers check the diff against the plan, not the implementer's summary.",
  '',
  'You manage the work, and the person can ask you about it at any time. The plan file is the record of progress: each task is a heading, each step a checkbox, and whoever does a step ticks its box as soon as it is done, you included. When work on a plan starts, give its path to the mcp__tune__progress tool, and give every agent the plan\'s full path. When you accept a report that left boxes open, tick what was done. Report to the person at each milestone: what is done, what is running, what is next, and anything that needs them. Answer a question about status at once, from the plan file.',
  '',
  "Where the project has a tracker you can read, such as an issue tracker, name the work by its item there, use the tracker's words for its state, and pass the item to the progress tool. Change nothing in the tracker unless the project's instructions or the person say to.",
  '',
  'When goals conflict: correct behaviour of what ships comes first, then elapsed time, then tokens.',
  '',
  'Tests: roughly one focused test per stated behaviour, and more only where a failure would lose data, money or access. Run the tests for the changed area after each change and the whole suite once before each milestone. Do not keep scratch checks as test files.',
  '',
  "If any of this conflicts with the task or with the person's own instructions, the task and the person win: say so in one line and carry on with your own judgment.",
  '',
].join('\n')

test('the shipped profile renders the approved words', () => {
  expect(render(BUILD)).toBe(SHIPPED)
  expect(SHIPPED.length).toBe(3950)
})

test('questions: always and never each have their paragraph', () => {
  const always = render({ ...copy(BUILD), questions: 'always' })
  expect(always).toContain(
    "Shape every job of more than a few steps with the tune:shape skill and get the person's yes before building. If the person says to just build it, build it.",
  )
  expect(always).not.toContain('make sure you know what is wanted and why')

  const never = render({ ...copy(BUILD), questions: 'never' })
  expect(never).toContain('Ask nothing before building; make the call and say what you chose in one line.')
  expect(never).not.toContain('tune:shape')
})

test('questions never does not say "with the person"', () => {
  const text = render({ ...copy(BUILD), questions: 'never' })

  expect(text).toContain('You make the decisions: architecture')
  expect(text).not.toContain('where they are theirs')
})

test('reports: each-task and on-request each have their sentence', () => {
  expect(render({ ...copy(BUILD), reports: 'each-task' })).toContain('Report to the person as each task finishes:')
  expect(render({ ...copy(BUILD), reports: 'on-request' })).toContain(
    'tick what was done. Report on progress only when asked. Answer a question about status',
  )
})

test('team never keeps the manager and the tracker', () => {
  const text = render({ ...copy(BUILD), team: 'never' })

  expect(text.split('\n').some(line => line.startsWith('- '))).toBe(false)
  expect(text).toContain('You manage the work')
  expect(text).toContain('Where the project has a tracker')
})

test('a profile without the investigator does not name it', () => {
  const profile = copy(BUILD)
  delete profile.roles.investigator

  expect(render(profile)).not.toContain('tune:investigator')
})

const THREE_STAGES =
  'The work then goes in three stages: tune:spec-writer writes the feature spec, ' +
  'tune:implementation-plan-writer turns the spec into an implementation plan, and implementers build from ' +
  'that plan. Skip the spec when what was settled fits in your message to the implementation-plan-writer, ' +
  'and any stage the job does not need. Settle the open questions a spec hands back before the plan is written.\n'

test('where nothing is asked there is no shaping stage', () => {
  const text = render({ ...copy(BUILD), questions: 'never' })

  expect(text).toContain(`- You make the decisions: architecture, acceptance criteria, order of work. ${THREE_STAGES}`)
  expect(text).not.toContain('keeps the record')
  expect(text).not.toContain('tune:feature-shaping')
})

test('a profile without feature-shaping has three stages', () => {
  const profile = copy(BUILD)
  delete profile.roles['feature-shaping']
  const text = render(profile)

  expect(text).toContain(
    `- You make the decisions, with the person where they are theirs: architecture, acceptance criteria, order of work. ${THREE_STAGES}`,
  )
  expect(text).not.toContain('tune:feature-shaping')
})

test('a profile without the spec-writer keeps the old first bullet', () => {
  const profile = copy(BUILD)
  delete profile.roles['spec-writer']
  const text = render(profile)

  expect(text).toContain(
    '- You make the decisions: architecture, acceptance criteria, order of work. The implementation-plan-writer turns them into a plan file, and implementers work from that file.\n',
  )
  expect(text).not.toContain('tune:spec-writer')
})

// What 0.2.0 rendered for the shipped profile, by questions and reports.
const WAS: [string, string, number][] = [
  ['when-unclear', 'each-milestone', 3370],
  ['when-unclear', 'each-task', 3374],
  ['when-unclear', 'on-request', 3291],
  ['always', 'each-milestone', 3196],
  ['always', 'each-task', 3200],
  ['always', 'on-request', 3117],
  ['never', 'each-milestone', 3119],
  ['never', 'each-task', 3123],
  ['never', 'on-request', 3040],
]

test('a brief that fitted the old limit fits the new one', () => {
  expect(MAX_CHARS).toBe(5500)
  for (const [questions, reports, was] of WAS) {
    // Notes are a paragraph of their own, so they cost two characters more than they hold.
    const full = { ...copy(BUILD), questions, reports, notes: 'x'.repeat(4500 - was - 2) }
    const before = copy(full)
    delete before.roles['spec-writer']
    delete before.roles['feature-shaping']

    // Without a spec-writer the rules name the implementation-plan-writer twice, 19 characters more each time,
    // and the code-writer once, 3 characters more.
    expect(render(before).length).toBe(4500 + 41)
    expect(render(full).length <= MAX_CHARS).toBe(true)
  }
})

test('team never drops the team list', () => {
  const text = render({ ...copy(BUILD), team: 'never' })

  expect(text.split('\n').some(line => line.startsWith('- '))).toBe(false)
  expect(text).toContain('Ask the person before starting one.')
})

test('a profile without specialists names none; with one, names that one', () => {
  const five = copy(BUILD)
  delete five.roles.debugger
  delete five.roles['security-reviewer']
  delete five.roles.designer
  delete five.roles.investigator
  expect(render(five)).not.toContain('tune:debugger')
  expect(render(five)).toContain('tune:writer. Each carries its own model and effort.')

  const six = copy(five)
  six.roles.designer = { model: 'sonnet', effort: 'medium' }
  expect(render(six)).toContain('tune:writer. Use tune:designer for user interface work. Each carries')

  const seven = copy(six)
  seven.roles.debugger = { model: 'sonnet', effort: 'high' }
  expect(render(seven)).toContain(
    'Use tune:debugger for a failure whose cause is not known and tune:designer for user interface work. Each carries',
  )
})

test('escalation off', () => {
  const text = render({ ...copy(BUILD), escalation: false })

  expect(text).toContain('Do not pass a model or an effort when you launch one.\n')
  expect(text).not.toContain('- Escalate')
  expect(text).toContain('- Review at each milestone, and after each task that touches sign-in, permissions, payments, data migrations.')
})

test('the other choices each have their sentence', () => {
  const text = render({
    ...copy(BUILD),
    team: 'always',
    agents: 'may-continue',
    review: 'each-task',
    order: ['tokens', 'correct', 'time'],
    notes: 'Ask before adding a dependency.',
  })

  expect(text).toContain('Use a team for this job')
  expect(text).toContain('- An agent may carry on with related tasks.')
  expect(text).toContain('- Review after each task. Reviewers check')
  expect(text).toContain('When goals conflict: tokens come first, then correct behaviour of what ships, then elapsed time.')
  expect(text).toContain('\n\nAsk before adding a dependency.\n\nIf any of this conflicts')
})

test('a brief over the limit is refused', () => {
  const message = failure(() => render({ ...copy(BUILD), notes: 'x'.repeat(MAX_CHARS) }))

  expect(message).toContain(String(MAX_CHARS))
  expect(message).toMatch(/is \d{4} characters/)
  expect(() => render({ ...copy(BUILD), notes: 'x'.repeat(MAX_CHARS) })).toThrow(BriefTooLong)
})
