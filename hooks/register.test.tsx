import type { On } from 'claude-code'
import { expect, test } from 'claude-code/testing'

const SAIDA = [
  'Gemini Models\tWeekly Limit Remaining\t98%\t2026-12-30T15:54:43Z',
  'Gemini Models\tFive Hour Limit Remaining\t97%\t2026-12-25T08:22:32Z',
  'Claude and GPT models\tFive Hour Limit Remaining\t96%\t',
].join('\r\n')

const FAIXA = {
  plugin: 'cotinha',
  component: 'AbovePrompt',
  surface: 'desktop',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 9 },
    view: {},
  },
} as const

function motor(on: On, idioma: string, temAgy: boolean) {
  on('process.run', () => {
    if (!temAgy) throw new Error('not found')
    return { value: { exitCode: 0, stdout: SAIDA, stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('clock.every', () => ({ value: undefined }))
  on('env.get', () => ({ value: undefined }))
  on('settings.read', () => ({ value: { language: idioma } }))
  on('session.usage', () => ({
    value: {
      startedAt: 0,
      context: { window: 1, used: 0 },
      rateLimits: [
        { kind: 'five_hour', percentUsed: 30.4 },
        { kind: 'seven_day', percentUsed: 10 },
      ],
    },
  }))
}

test('mostra Claude e agy no idioma do app', async ($, on) => {
  motor(on, 'portuguese', true)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(FAIXA)

  for (const texto of [/^Claude$/, /^70%$/, /^semana$/, /^Gemini$/, /^97%$/, /^Claude\/GPT \(agy\)$/]) {
    expect(await ui.find({ type: 'Text', text: texto })).toBeDefined()
  }
  expect((await ui.find({ type: 'Svg' }))?.props.source).toContain('rx="4"')
  await ui.unmount()
})

test('sem agy sobra só o Claude, em inglês', async ($, on) => {
  motor(on, 'english', false)
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  const ui = await $.ui.mount(FAIXA)

  expect(await ui.find({ type: 'Text', text: /^week$/ })).toBeDefined()
  expect(await ui.find({ type: 'Text', text: /Gemini|agy/ })).toBeUndefined()
  await ui.unmount()
})
