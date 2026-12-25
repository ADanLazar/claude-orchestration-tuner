// The hooks that sit on a session: start, each prompt, the system prompt, /tune, each model request.
import { expect, test } from 'claude-code/testing'

import { GUARD, render } from './brief'
import { BUILD, copy, fake, latest, mainRanAt, makeIo, START } from './kit'

const COMPOSE = { model: 'claude-fable-5-2', promptModel: 'claude-fable-5-2', surfaces: [], tools: [], outputStyle: null, traits: [] }

test('a session starts with the personas registered and no toast', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)

  expect(world.registered.length).toBe(11)
  expect(latest(world, 'writer')!.model).toBe('haiku')
  expect(latest(world, 'writer')!.effort).toBe('high')
  expect(world.toasts).toEqual([])
  expect(world.writes).toBe(0)
})

test('the brief is added to the system prompt behind the guard', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const { sections } = await $.prompt.compose(COMPOSE as any)
  const last = sections[sections.length - 1]!

  expect(sections[0]!.id).toBe('intro')
  expect(last.id).toBe('tune:brief')
  expect(last.scope).toBe('session')
  expect(last.text).toBe(`${GUARD}\n\n${render(BUILD)}`)
})

test('no brief, no section', async ($, on) => {
  const world = makeIo()
  world.failRead.add('/plugins/tune/profiles/build.json')
  fake(on, world)
  await $.session.start(START)
  const { sections } = await $.prompt.compose(COMPOSE as any)

  expect(sections.map((section: any) => section.id)).toEqual(['intro'])
  expect(world.registered).toEqual([])
})

test('a persona that cannot be registered is said once in a toast', async ($, on) => {
  const world = makeIo()
  world.failRegister.add('designer')
  fake(on, world)
  await $.session.start(START)

  expect(world.toasts.length).toBe(1)
  expect(world.toasts[0]).toMatch(/^tune: designer: could not be registered/)
})

test('a change made elsewhere is applied at the next prompt and handed to the conversation', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)

  const changed = copy(BUILD)
  changed.roles['code-writer'] = { model: 'opus', effort: 'high' }
  changed.review = 'each-task'
  world.store['profile:build'] = changed
  world.store.stamp = 'elsewhere-1'
  const sent = await $.prompt.submit({ text: 'next' } as any)

  expect(latest(world, 'code-writer')!.model).toBe('opus')
  expect(sent.text).toBe('next')
  expect(sent.context?.length).toBe(1)
  expect(sent.context?.[0]).toMatch(/^Tune: the profile in force changed\. These rules replace the earlier Tune rules/)
  expect(sent.context?.[0]).toContain('Review after each task.')

  const again = await $.prompt.submit({ text: 'and again' } as any)
  expect(again.context ?? []).toEqual([])
})

test('a prompt with nothing changed re-registers nothing and carries nothing', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const sent = await $.prompt.submit({ text: 'hello' } as any)

  expect(world.registered.length).toBe(11)
  expect(sent.context ?? []).toEqual([])
})

test('the profile in force deleted elsewhere falls back to build at the next prompt', async ($, on) => {
  const fast = { ...copy(BUILD), name: 'fast' }
  fast.roles['code-writer'] = { model: 'haiku', effort: 'low' }
  const world = makeIo({ profiles: { fast }, inForce: 'fast', stamp: 's3' })
  fake(on, world)
  await $.session.start(START)
  expect(latest(world, 'code-writer')!.model).toBe('haiku')

  delete world.store['profile:fast']
  world.store.stamp = 's4'
  const sent = await $.prompt.submit({ text: 'go' } as any)

  expect(sent.text).toBe('go')
  expect(latest(world, 'code-writer')!.model).toBe('sonnet')
  expect(sent.context?.[0]).toContain('Tune profile: build.')
})

test('a failing store never stops a prompt or the system prompt', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  world.failStore = true
  const sent = await $.prompt.submit({ text: 'still here' } as any)
  const { sections } = await $.prompt.compose(COMPOSE as any)

  expect(sent.text).toBe('still here')
  expect(sections[sections.length - 1]!.id).toBe('tune:brief')
})

test('a slash command is passed on untouched', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  world.store.stamp = 's9'
  const sent = await $.prompt.submit({ text: '/help', command: { name: 'help' } } as any)

  expect(sent.context ?? []).toEqual([])
  expect(world.registered.length).toBe(11)
})

test('/tune with words answers, applies the change and hands over changed rules', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)

  const level = await $.command.run({ command: 'tune', args: 'set code-writer effort max' } as any)
  expect(level.text).toMatch(/^build: code-writer effort is now max\./)
  expect(latest(world, 'code-writer')!.effort).toBe('max')
  // Levels are not in the rules, so the conversation has nothing new to read.
  expect(level.context ?? []).toEqual([])

  const rule = await $.command.run({ command: 'tune', args: 'set review each-task' } as any)
  expect(rule.context?.[0]).toContain('Review after each task.')
  const sent = await $.prompt.submit({ text: 'go' } as any)
  expect(sent.context ?? []).toEqual([])
})

test('/tune with a refused command changes nothing', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const answer = await $.command.run({ command: 'tune', args: 'use nothing' } as any)

  expect(answer.text).toBe("tune: no profile named 'nothing'")
  expect(world.registered.length).toBe(11)
})

test('rules changed and changed back are handed over each time', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)

  const there = await $.command.run({ command: 'tune', args: 'set review each-task' } as any)
  expect(there.context?.[0]).toContain('Review after each task.')
  const back = await $.command.run({ command: 'tune', args: 'set review each-milestone' } as any)
  expect(back.context?.[0]).toContain('Review at each milestone')
})

test('a session whose store fails from the start still has the shipped rules and levels', async ($, on) => {
  const world = makeIo({ profiles: { fast: { ...copy(BUILD), name: 'fast' } }, inForce: 'fast' })
  world.failStore = true
  fake(on, world)
  await $.session.start(START)
  const { sections } = await $.prompt.compose(COMPOSE as any)
  const sent = await $.prompt.submit({ text: 'go' } as any)

  expect(world.registered.length).toBe(11)
  expect(sections[sections.length - 1]!.text).toContain('Tune profile: build.')
  expect(sent.text).toBe('go')
})

test('a persona that fails on a later refresh is said once, not at every prompt', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  world.failRegister.add('designer')
  world.store.stamp = 'elsewhere-1'
  await $.prompt.submit({ text: 'one' } as any)
  world.store.stamp = 'elsewhere-2'
  await $.prompt.submit({ text: 'two' } as any)

  expect(world.toasts.length).toBe(1)
  expect(world.toasts[0]).toMatch(/^tune: designer: could not be registered/)
})

test('turn.step passes the request through', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const pieces = await mainRanAt($, 'claude-fable-5-2', 'max')

  expect(world.requests).toBe(1)
  expect(pieces.some(piece => piece.text === 'ran at max')).toBe(true)
})

test('a reload hands the new rules to the open conversation', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const before = await $.prompt.submit({ text: 'before' } as any)
  expect(before.context ?? []).toEqual([])

  // An update brings other rules, and the plugin is loaded again under the open conversation.
  world.files['/plugins/tune/profiles/build.json'] = JSON.stringify({ ...copy(BUILD), review: 'each-task' })
  await $.session.start(START)
  const sent = await $.prompt.submit({ text: 'after' } as any)

  expect(sent.context?.[0]).toContain('Review after each task.')
})

test('a session started after another ended is handed nothing', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  await $.session.end({ sessionId: 's1', reason: 'clear' } as any)

  // The next session composes its own prompt, with the rules as they are now.
  world.files['/plugins/tune/profiles/build.json'] = JSON.stringify({ ...copy(BUILD), review: 'each-task' })
  await $.session.start(START)
  const sent = await $.prompt.submit({ text: 'go' } as any)

  expect(sent.context ?? []).toEqual([])
})
