import { expect, test } from 'claude-code/testing'

import { asSavedBefore, BUILD, copy, fake, latest, mainRanAt, makeIo, ownIn, PANE, START, words } from './kit'

const FAST = { ...copy(BUILD), name: 'fast' }
const has = async (ui: any, type: string, key: string): Promise<boolean> => (await ui.find({ type, key })) !== undefined
const stored = ownIn

test('the panel draws on every surface', async ($, on) => {
  fake(on, makeIo())
  await $.session.start(START)
  for (const surface of ['terminal', 'desktop', 'vscode', 'mobile'] as const) {
    const ui = await $.ui.mount({ ...PANE, surface })
    const text = await words(ui)
    expect(text).toMatch(/Tune · build/)
    expect(text).toMatch(/build: Builds with a team of role agents\./)
    expect(text).toMatch(/running now/)
    expect(await has(ui, 'Select', 'effort:code-writer')).toBe(true)
    expect(await has(ui, 'Select', 'model:security-reviewer')).toBe(true)
    expect(await has(ui, 'Button', 'use:build')).toBe(true)
    await ui.unmount()
  }
})

test('choosing an effort changes the profile and registers the persona again', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.select({ key: 'effort:code-writer', value: 'xhigh' })
  await ui.select({ key: 'model:writer', value: 'sonnet' })

  expect(stored(world).build.roles['code-writer'].effort).toBe('xhigh')
  expect(latest(world, 'code-writer')!.effort).toBe('xhigh')
  expect(latest(world, 'writer')!.model).toBe('sonnet')
  await ui.unmount()
})

test('changing the shipped profile marks it changed and offers reset; reset returns the shipped level', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await has(ui, 'Button', 'reset')).toBe(false)
  expect(await has(ui, 'Button', 'delete')).toBe(false)

  await ui.select({ key: 'effort:code-writer', value: 'low' })
  expect(await words(ui)).toMatch(/changed from the shipped profile/)
  await ui.press({ key: 'reset' })

  expect(stored(world).build).toBe(undefined)
  expect(latest(world, 'code-writer')!.effort).toBe('medium')
  expect(await has(ui, 'Button', 'reset')).toBe(false)
  await ui.unmount()
})

test('new makes a copy and puts it in force; a second new makes -3', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'new' })

  expect(world.store.inForce).toBe('build-2')
  expect(stored(world)['build-2'].name).toBe('build-2')
  expect(await words(ui)).toMatch(/Tune · build-2/)

  await ui.press({ key: 'new' })
  expect(world.store.inForce).toBe('build-3')
  expect(Object.keys(stored(world)).sort()).toEqual(['build-2', 'build-3'])
  await ui.unmount()
})

test('pressing a profile puts it in force', async ($, on) => {
  const fast = copy(FAST)
  fast.roles['code-writer'] = { model: 'haiku', effort: 'low' }
  const world = makeIo({ profiles: { fast } })
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'use:fast' })

  expect(world.store.inForce).toBe('fast')
  expect(latest(world, 'code-writer')!.model).toBe('haiku')
  expect(await has(ui, 'Button', 'delete')).toBe(true)
  await ui.unmount()
})

test('delete asks twice', async ($, on) => {
  const world = makeIo({ profiles: { fast: FAST }, inForce: 'fast' })
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'delete' })

  expect(stored(world).fast !== undefined).toBe(true)
  expect(await words(ui)).toMatch(/Delete fast\? Press delete again\./)

  await ui.press({ key: 'delete' })
  expect(stored(world).fast).toBe(undefined)
  expect(world.store.inForce).toBe('build')
  expect(await words(ui)).toMatch(/Tune · build/)
  await ui.unmount()
})

test('another press between clears the question', async ($, on) => {
  const world = makeIo({ profiles: { fast: FAST }, inForce: 'fast' })
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'delete' })
  await ui.select({ key: 'effort:code-writer', value: 'low' })
  expect((await words(ui)).includes('Press delete again')).toBe(false)

  await ui.press({ key: 'delete' })
  expect(stored(world).fast !== undefined).toBe(true)
  await ui.unmount()
})

test('a rule select changes the brief', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.select({ key: 'review', value: 'each-task' })
  await ui.select({ key: 'order', value: 'time,correct,tokens' })
  await ui.select({ key: 'escalation', value: 'off' })
  await ui.unmount()

  expect(stored(world).build.review).toBe('each-task')
  expect(stored(world).build.order).toEqual(['time', 'correct', 'tokens'])
  expect(stored(world).build.escalation).toBe(false)
  // The conversation is given the changed rules beside its next prompt.
  const sent = await $.prompt.submit({ text: 'go' } as any)
  expect(sent.context?.[0]).toContain('Review after each task.')
})

test('a full model id is shown as its own option', async ($, on) => {
  const changed = copy(BUILD)
  changed.roles['implementation-plan-writer'] = { model: 'claude-opus-5-5', effort: 'high' }
  fake(on, makeIo({ profiles: { build: changed } }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const select: any = await ui.find({ type: 'Select', key: 'model:implementation-plan-writer' })

  expect(select.props.value).toBe('claude-opus-5-5')
  expect(select.props.options.map((option: any) => option.value)).toEqual(['haiku', 'sonnet', 'opus', 'fable', 'claude-opus-5-5'])
  await ui.unmount()
})

/** The persona rows of the levels list, in order, each as one line: what it writes and the two levels picked. */
async function personaRows(ui: any): Promise<string[]> {
  const shown = (node: any): string =>
    typeof node === 'string' ? node : node.type === 'Select' ? String(node.props.value) : (node.children ?? []).map(shown).join('')
  const boxes: any[] = await ui.findAll({ type: 'Box' })

  return boxes
    .filter(box => box.children.some((child: any) => String(child.props?.key).startsWith('model:')))
    .map(box => box.children.map(shown).join(' '))
}

test('the four stage agents come first and are tagged', async ($, on) => {
  fake(on, makeIo())
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const rows = await personaRows(ui)

  expect(rows.length).toBe(11)
  expect(rows[0]).toMatch(/^feature-shaping\s+.*fable.*medium.*\bshape\b/)
  expect(rows[1]).toMatch(/^spec-writer\s+.*fable.*high.*\bspec\b/)
  expect(rows[2]).toMatch(/^implementation-plan-writer\s+.*opus.*high.*\bplan\b/)
  expect(rows[3]).toMatch(/^code-writer\s+.*sonnet.*medium.*\bbuild\b/)
  expect(rows.slice(4).filter(row => /\b(shape|spec|plan|build)\s*$/.test(row))).toEqual([])
  expect((await ui.find({ type: 'Text', text: /^ build$/ }))?.props.dimColor).toBe(true)
  await ui.unmount()
})

/** Each levels row's width in columns, as drawn: its strings, and ` ▾` after each picker's value. */
async function rowWidths(ui: any): Promise<number[]> {
  const width = (node: any): number =>
    typeof node === 'string'
      ? node.length
      : node.type === 'Select'
        ? String(node.props.value).length + 2
        : (node.children ?? []).reduce((sum: number, child: any) => sum + width(child), 0)
  const boxes: any[] = await ui.findAll({ type: 'Box' })

  return boxes
    .filter(box => box.children.some((child: any) => String(child.props?.key).startsWith('model:')))
    .map(box => width(box))
}

/** A full model id on the longest name: the row is too wide even without its tag. */
function longModel(): typeof FAST {
  const own = copy(FAST)
  own.roles['implementation-plan-writer'] = { model: 'claude-sonnet-5-5', effort: 'medium' }

  return own
}

/** Every role at the widest short values, and the long name's row marked new: its level is then the shipped one. */
function widest(): ReturnType<typeof makeIo> {
  const even = copy(FAST)
  for (const role of Object.keys(even.roles)) {
    even.roles[role] = { model: 'sonnet', effort: 'medium' }
  }
  const shipped = copy(BUILD)
  shipped.roles['implementation-plan-writer'] = { model: 'sonnet', effort: 'medium' }
  delete even.roles['implementation-plan-writer']
  const world = makeIo({ profiles: { fast: even }, inForce: 'fast' })
  world.files['/plugins/tune/profiles/build.json'] = JSON.stringify(shipped)

  return world
}

test('no levels row is wider than the pane', async ($, on) => {
  fake(on, makeIo({ profiles: { fast: longModel() } }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const widths = await rowWidths(ui)

  expect(widths.length).toBe(11)
  expect(widths.filter(width => width > PANE.props.bodyColumns)).toEqual([])

  await ui.press({ key: 'use:fast' })
  const longer = await rowWidths(ui)
  expect(longer.length).toBe(11)
  expect(longer.filter(width => width > PANE.props.bodyColumns)).toEqual([])
  await ui.unmount()
})

test('a long name gives way to a long model', async ($, on) => {
  fake(on, makeIo({ profiles: { fast: longModel() }, inForce: 'fast' }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect((await rowWidths(ui))[2]! <= PANE.props.bodyColumns).toBe(true)
  expect((await personaRows(ui))[2]).toMatch(/^implement\S*…\s+claude-sonnet-5-5\s+medium$/)
  await ui.unmount()
})

test('no levels row is wider than the pane at the widest values', async ($, on) => {
  fake(on, widest())
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const widths = await rowWidths(ui)

  expect(widths.length).toBe(11)
  expect(widths.filter(width => width > PANE.props.bodyColumns)).toEqual([])
  await ui.unmount()
})

test('the long name keeps its tag when it fits', async ($, on) => {
  fake(on, makeIo())
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect((await personaRows(ui))[2]).toMatch(/^implementation-plan-writer\s+opus\s+high\s+plan$/)
  await ui.unmount()
})

test('the tag gives way when the row would not fit', async ($, on) => {
  fake(on, widest())
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect((await personaRows(ui))[2]).toMatch(/^implementation-plan-writer\s+new\s+sonnet\s+medium$/)
  await ui.unmount()
})

test('a long name keeps a space before its level under running now', async ($, on) => {
  const world = makeIo()
  world.agents = [
    { id: 'a1', type: 'tune:implementation-plan-writer', taskStatus: 'running', model: 'claude-opus-5-5', effort: 'high' },
  ]
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/implementation-plan-writer opus \/ high/)
  await ui.unmount()
})

test('a running row too wide for the pane leaves out its token count', async ($, on) => {
  const world = makeIo()
  world.agents = [
    {
      id: 'a1',
      type: 'tune:implementation-plan-writer',
      taskStatus: 'running',
      model: 'claude-sonnet-5-5',
      effort: 'medium',
      tokenCount: 1_200_000,
    },
  ]
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const rows = (await words(ui)).split('\n').filter(line => line.includes('sonnet / medium'))

  expect(rows.length).toBe(1)
  expect(rows[0]!.length <= PANE.props.bodyColumns).toBe(true)
  expect(rows[0]).toMatch(/^implementation-plan-writer sonnet \/ medium$/)
  await ui.unmount()
})

test('a row with a full model id carries no stage tag', async ($, on) => {
  const own = copy(FAST)
  own.roles['code-writer'] = { model: 'claude-sonnet-5-5', effort: 'high' }
  fake(on, makeIo({ profiles: { fast: own }, inForce: 'fast' }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const rows = await personaRows(ui)

  expect(rows[3]).toMatch(/^code-writer\s+.*claude-sonnet-5-5.*high/)
  expect(rows[3]).not.toMatch(/\bbuild\s*$/)
  expect(rows[2]).toMatch(/^implementation-plan-writer\s+.*\bplan\s*$/)
  await ui.unmount()
})

test('the feature-shaping row is marked new on a profile saved by 0.3.0', async ($, on) => {
  fake(on, makeIo({ profiles: { fast: asSavedBefore(FAST) }, inForce: 'fast' }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect((await personaRows(ui))[0]).toMatch(/^feature-shaping\s+new\s+fable\s+medium\s+shape$/)
  expect((await rowWidths(ui)).filter(width => width > PANE.props.bodyColumns)).toEqual([])
  await ui.unmount()
})

test('the spec-writer\'s row is marked new on a profile saved by 0.2.0', async ($, on) => {
  const older = asSavedBefore(FAST)
  delete older.roles['spec-writer']
  fake(on, makeIo({ profiles: { fast: older }, inForce: 'fast' }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/spec-writer\s+new/)
  await ui.unmount()
})

test('the investigator\'s row is marked new on a profile saved by 0.1.0', async ($, on) => {
  const older = asSavedBefore(FAST)
  delete older.roles.investigator
  delete older.questions
  delete older.reports
  fake(on, makeIo({ profiles: { fast: older }, inForce: 'fast' }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/investigator\s+new/)
  await ui.unmount()
})

test('a filled profile shows new on the filled row and keep saves it', async ($, on) => {
  const older: any = copy(FAST)
  delete older.roles.designer
  const world = makeIo({ profiles: { fast: older }, inForce: 'fast' })
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/designer\s+new/)
  await ui.press({ key: 'keep' })
  expect(stored(world).fast.roles.designer).toEqual({ model: 'fable', effort: 'medium' })
  expect(await has(ui, 'Button', 'keep')).toBe(false)
  await ui.unmount()
})

test('a broken profile can be deleted from the panel, on the second press', async ($, on) => {
  const world = makeIo({ profiles: { odd: null } })
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/odd cannot be read/)
  expect(await has(ui, 'Button', 'use:odd')).toBe(false)
  await ui.press({ key: 'delete-broken:odd' })
  expect('odd' in stored(world)).toBe(true)
  expect(await words(ui)).toMatch(/Delete odd\? Press delete it again\./)

  await ui.press({ key: 'delete-broken:odd' })
  expect('odd' in stored(world)).toBe(false)
  await ui.unmount()
})

test('the command field runs a command and shows its answer', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.input({ key: 'command', text: 'set notes Ask before adding a dependency.' })

  expect(stored(world).build.notes).toBe('Ask before adding a dependency.')
  expect(await words(ui)).toMatch(/build: notes is now Ask before adding a dependency\./)

  await ui.input({ key: 'command', text: 'use nothing' })
  expect(await words(ui)).toMatch(/tune: no profile named 'nothing'/)
  expect(world.store.inForce).toBe(undefined)
  await ui.unmount()
})

test('why shows a reason for each row', async ($, on) => {
  fake(on, makeIo())
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await words(ui)).includes('Speed and intelligence.')).toBe(false)

  await ui.press({ key: 'why' })
  const text = await words(ui)
  expect(text).toMatch(/code-writer: sonnet \/ medium, 1x the price of Sonnet/)
  expect(text).toMatch(/Speed and intelligence\. The starting point for agentic coding\./)
  expect(text).toMatch(/you: fable \/ high, 4x the price of Sonnet/)

  await ui.press({ key: 'why' })
  expect((await words(ui)).includes('Speed and intelligence.')).toBe(false)
  await ui.unmount()
})

test('the panel says when the main conversation runs at another effort, and what is running', async ($, on) => {
  const world = makeIo()
  world.agents = [
    { id: 'a1', type: 'tune:code-writer', taskStatus: 'running', model: 'claude-sonnet-5-5', effort: 'medium', tokenCount: 42000 },
    { id: 'a2', type: 'tune:writer', taskStatus: 'completed', model: 'claude-haiku-5-5', effort: 'high', tokenCount: 9000 },
  ]
  fake(on, world)
  await $.session.start(START)
  await mainRanAt($, 'claude-fable-5-2', 'medium')
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const text = await words(ui)

  expect(text).toMatch(/you\s+fable \/ high/)
  expect(text).toMatch(/now: medium - set with \/effort high/)
  expect(text).toMatch(/code-writer\s+sonnet \/ medium\s+42K/)
  expect(text).not.toMatch(/writer\s+haiku \/ high\s+9K/)
  await ui.unmount()
})

test('/tune with no words opens the panel and says so in one line', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const answer = await $.command.run({ command: 'tune', args: '' } as any)

  expect(world.opened).toEqual(['tune'])
  expect(world.openArgs[0]!.closeOnEscape).toBe(true)
  expect(world.openArgs[0]!.focus).toBe(true)
  expect(world.openArgs[0]!.rows).toBe(39)
  const text = answer.text ?? ''
  expect(text).toMatch(/^The Tune panel is open\./)
  expect(text.includes('\n')).toBe(false)
  expect(text).toContain('Esc')
})

test('/tune says where the panel is, by the layout of the terminal', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const classic = await $.command.run({ command: 'tune', args: '', presentation: { isFullscreen: false, columns: 120 } } as any)
  const full = await $.command.run({ command: 'tune', args: '', presentation: { isFullscreen: true, columns: 180 } } as any)

  expect(classic.text).toContain('above the prompt')
  expect(classic.text).toContain('For a panel at the side, widen the window or type /tui fullscreen.')
  expect(full.text).toContain('at the side')
  expect((full.text ?? '').includes('/tui')).toBe(false)
})

test('the panel has a close button, on the terminal and the desktop app', async ($, on) => {
  const world = makeIo({ profiles: { fast: FAST }, inForce: 'fast' })
  fake(on, world)
  await $.session.start(START)
  for (const surface of ['terminal', 'desktop'] as const) {
    await $.command.run({ command: 'tune', args: '' } as any)
    const ui = await $.ui.mount({ ...PANE, surface })
    await ui.press({ key: 'delete' })
    await ui.press({ key: 'close' })
    await ui.unmount()
  }

  expect(world.closed).toEqual(['tune', 'tune'])
  // Closing with a delete still unanswered does not leave it armed.
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await words(ui)).includes('Press delete again')).toBe(false)
  await ui.unmount()
})

test('/tune close closes the panel', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  await $.command.run({ command: 'tune', args: '' } as any)
  const answer = await $.command.run({ command: 'tune', args: 'close' } as any)

  expect(world.closed).toEqual(['tune'])
  expect(answer.text).toBe('The Tune panel is closed.')
})

test('shown above the prompt, the panel says how to have it at the side', async ($, on) => {
  fake(on, makeIo())
  await $.session.start(START)
  const inline = await $.ui.mount({ ...PANE, props: { ...PANE.props, placement: 'inline' }, surface: 'terminal' } as any)
  expect(await words(inline)).toContain('Shown above the prompt. For a panel at the side, widen the window or type /tui fullscreen.')
  await inline.unmount()

  const docked = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await words(docked)).includes('/tui fullscreen')).toBe(false)
  await docked.unmount()

  const desktop = await $.ui.mount({ ...PANE, props: { ...PANE.props, placement: 'inline' }, surface: 'desktop' } as any)
  expect((await words(desktop)).includes('/tui fullscreen')).toBe(false)
  await desktop.unmount()
})

test('the widget form is one line', async ($, on) => {
  fake(on, makeIo())
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, props: { ...PANE.props, placement: 'widget' }, surface: 'desktop' } as any)

  expect((await words(ui)).trim()).toBe('tune: build · code sonnet/med')
  expect(await has(ui, 'Select', 'effort:code-writer')).toBe(false)
  await ui.unmount()
})

test('the panel says so when nothing could be loaded', async ($, on) => {
  const world = makeIo()
  world.failRead.add('/plugins/tune/profiles/build.json')
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/the shipped profile could not be read/)
  expect(await has(ui, 'Select', 'effort:code-writer')).toBe(false)
  await ui.unmount()
})

test('a changed copy of the shipped profile that cannot be read is shown, with reset', async ($, on) => {
  const world = makeIo({ profiles: { build: { ...copy(BUILD), team: 'sometimes' } } })
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/your changed build cannot be read; its shipped values are in force/)
  await ui.press({ key: 'reset' })
  expect('build' in ownIn(world)).toBe(false)
  expect((await words(ui)).includes('cannot be read')).toBe(false)
  await ui.unmount()
})

test('a profile whose name every object answers to draws like any other', async ($, on) => {
  const odd = { ...copy(BUILD), name: 'constructor' }
  fake(on, makeIo({ profiles: { constructor: odd }, inForce: 'constructor' }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await words(ui)).toMatch(/Tune · constructor/)
  expect(await has(ui, 'Select', 'effort:code-writer')).toBe(true)
  expect(await has(ui, 'Button', 'keep')).toBe(false)
  await ui.unmount()
})

test('every profile has a button, past the ninth too', async ($, on) => {
  const profiles: Record<string, unknown> = {}
  for (const letter of 'abcdefghij') {
    profiles[`p-${letter}`] = { ...copy(BUILD), name: `p-${letter}` }
  }
  const world = makeIo({ profiles })
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })

  expect(await has(ui, 'Button', 'use:p-j')).toBe(true)
  await ui.press({ key: 'use:p-j' })
  expect(world.store.inForce).toBe('p-j')
  await ui.unmount()
})

test('choosing the value already shown changes nothing', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.select({ key: 'effort:code-writer', value: 'medium' })
  await ui.select({ key: 'model:writer', value: 'haiku' })
  await ui.select({ key: 'team', value: 'when-split' })
  await ui.select({ key: 'escalation', value: 'on' })
  await ui.select({ key: 'order', value: 'correct,time,tokens' })

  expect(stored(world).build).toBe(undefined)
  expect(world.writes).toBe(0)
  expect((await words(ui)).includes('changed from the shipped profile')).toBe(false)
  await ui.unmount()
})

test('the delete question does not outlive the panel', async ($, on) => {
  const world = makeIo({ profiles: { fast: FAST }, inForce: 'fast' })
  fake(on, world)
  await $.session.start(START)
  let ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'delete' })
  await ui.unmount()

  // The person closes the panel and later opens it again.
  await $.command.run({ command: 'tune', args: '' } as any)
  ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await words(ui)).includes('Press delete again')).toBe(false)
  await ui.press({ key: 'delete' })
  expect(stored(world).fast !== undefined).toBe(true)
  await ui.unmount()
})

test('no letter or digit typed at the panel changes anything', async ($, on) => {
  // The panel takes the keyboard when it opens: a shortcut on "+ new" or "delete"
  // would fire for someone who simply started typing their next prompt.
  const changed = copy(BUILD)
  changed.roles['code-writer'] = { model: 'opus', effort: 'high' }
  fake(on, makeIo({ profiles: { build: changed, fast: FAST }, inForce: 'fast' }))
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  const buttons: any[] = await ui.findAll({ type: 'Button' })
  const withKeys = buttons.filter(button => button.props.hotkey !== undefined).map(button => button.key)

  expect(buttons.length >= 5).toBe(true)
  expect(withKeys).toEqual([])
  await ui.unmount()
})

test('the rules hold the two new dials', async ($, on) => {
  const world = makeIo()
  fake(on, world)
  await $.session.start(START)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await has(ui, 'Select', 'questions')).toBe(true)
  expect(await has(ui, 'Select', 'reports')).toBe(true)
  await ui.select({ key: 'reports', value: 'each-task' })
  await ui.unmount()

  expect(stored(world).build.reports).toBe('each-task')
})
