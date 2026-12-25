import { expect, test } from 'claude-code/testing'

import { apply } from './apply'
import { BUILD, copy, latest, makeIo, ROOT } from './kit'

test('each persona is registered at the profile\'s level', async () => {
  const fake = makeIo()
  const profile = copy(BUILD)
  profile.roles['code-writer'] = { model: 'opus', effort: 'xhigh' }

  expect(await apply(fake.io, profile)).toEqual([])
  expect(fake.registered.map(spec => spec.name).sort()).toEqual(Object.keys(BUILD.roles).sort())
  expect(latest(fake, 'code-writer')).toEqual({
    name: 'code-writer',
    description: 'Use for code-writer work.',
    prompt: 'You are the code-writer.',
    model: 'opus',
    effort: 'xhigh',
  })
  expect(latest(fake, 'code-reviewer')!.disallowedTools).toEqual(['Write', 'Edit'])
  expect(latest(fake, 'code-reviewer')!.model).toBe('sonnet')
})

test('the investigator is registered read-only at its level', async () => {
  const fake = makeIo()

  expect(await apply(fake.io, BUILD)).toEqual([])
  expect(latest(fake, 'investigator')).toMatchObject({ model: 'sonnet', effort: 'high', disallowedTools: ['Write', 'Edit'] })
})

test('feature-shaping is registered at fable / medium and may edit', async () => {
  const fake = makeIo()

  expect(await apply(fake.io, BUILD)).toEqual([])
  expect(latest(fake, 'feature-shaping')).toMatchObject({ model: 'fable', effort: 'medium' })
  expect(latest(fake, 'feature-shaping')!.disallowedTools).toBe(undefined)
})

test('the spec-writer is registered at fable / high and may edit', async () => {
  const fake = makeIo()

  expect(await apply(fake.io, BUILD)).toEqual([])
  expect(latest(fake, 'spec-writer')).toMatchObject({ model: 'fable', effort: 'high' })
  expect(latest(fake, 'spec-writer')!.disallowedTools).toBe(undefined)
})

test('a persona whose file cannot be read is reported and the rest register', async () => {
  const fake = makeIo()
  fake.failRead.add(`${ROOT}/agents/writer.md`)
  const problems = await apply(fake.io, BUILD)

  expect(problems.length).toBe(1)
  expect(problems[0]).toMatch(/^writer: /)
  expect(fake.registered.length).toBe(10)
})

test('a refused registration is reported', async () => {
  const fake = makeIo()
  fake.failRegister.add('designer')
  const problems = await apply(fake.io, BUILD)

  expect(problems).toEqual(['designer: could not be registered (the schema refuses it)'])
  expect(fake.registered.length).toBe(10)
})
