import { atom, read, update } from 'claude-code'
import type { Register, SessionRateLimit } from 'claude-code'

import type { Grupo } from '../types'

const CINCO_MIN = 5 * 60_000
const TEXTOS = {
  en: { semana: 'week', gasto: 'spend', fora: 'unavailable' },
  pt: { semana: 'semana', gasto: 'gasto', fora: 'indisponível' },
  es: { semana: 'semana', gasto: 'gasto', fora: 'no disponible' },
}
type Idioma = keyof typeof TEXTOS

const claude = atom({ plugin: 'cotinha', key: 'claude' } as const, null)
const outras = atom({ plugin: 'cotinha', key: 'outras' } as const, [] as Grupo[])

function idiomaDe(...pistas: string[]): Idioma {
  for (const p of pistas) {
    const s = p.trim().toLowerCase()
    if (/^(pt|portugu)/.test(s)) return 'pt'
    if (/^(es|spanish|espa)/.test(s)) return 'es'
    if (/^(en|ingl)/.test(s)) return 'en'
  }
  return 'en'
}

// junta linhas `nome \t janela \t resta% [\t cor]` em um grupo por nome
function agrupa(linhas: [nome: string, rotulo: string, resto: string, cor: string][]): Grupo[] {
  const grupos = new Map<string, Grupo>()
  for (const [nome, rotulo, resto, cor] of linhas) {
    const resta = parseFloat(resto)
    if (!nome || !rotulo || !resto.trim().endsWith('%') || Number.isNaN(resta)) continue
    const g = grupos.get(nome) ?? { nome, cor, barras: [] }
    g.barras.push({ rotulo, resta: Math.min(100, Math.max(0, Math.round(resta))) })
    grupos.set(nome, g)
  }
  return [...grupos.values()]
}

const colunas = (saida: string) => saida.split(/\r?\n/).map(l => l.split('\t'))

// `agy usage`: grupo, janela, resto e reinício
const doAgy = (saida: string, semana: string): Grupo[] =>
  agrupa(
    colunas(saida).map(([grupo = '', janela = '', resto = '']) => {
      const gemini = grupo.startsWith('Gemini')
      return [
        grupo && (gemini ? 'Gemini' : 'Claude/GPT (agy)'),
        janela.startsWith('Five') ? '5h' : semana,
        resto,
        gemini ? '#4285f4' : '#10a37f',
      ]
    }),
  ).map(g => ({ ...g, barras: g.barras.sort(a => (a.rotulo === '5h' ? -1 : 1)) }))

// trilho e preenchimento com pontas redondas; o cinza translúcido serve aos temas claro e escuro
const pilula = (resta: number, cor: string) =>
  '<svg xmlns="http://www.w3.org/2000/svg" width="112" height="8">' +
  '<rect width="112" height="8" rx="4" fill="#808080" fill-opacity="0.28"/>' +
  // abaixo de 8px de largura o rx deixaria de ser redondo
  (resta > 0 ? `<rect width="${Math.max(8, (112 * resta) / 100)}" height="8" rx="4" fill="${/^#[0-9a-f]{3,8}$/i.test(cor) ? cor : '#a78bfa'}"/>` : '') +
  '</svg>'

// o app informa quanto foi usado; a barra mostra quanto resta
function doClaude(limites: readonly SessionRateLimit[], textos: (typeof TEXTOS)[Idioma]): Grupo | null {
  const nomes: Record<string, string> = { five_hour: '5h', seven_day: textos.semana, spend_limit: textos.gasto }
  const barras = limites.map(l => ({
    rotulo: nomes[l.kind] ?? l.kind,
    resta: Math.min(100, Math.max(0, Math.round(100 - l.percentUsed))),
  }))
  return barras.length ? { nome: 'Claude', cor: '#d97757', barras } : null
}

export const register: Register = (on, options) => {
  let textos = TEXTOS.en

  on('session.start', async ($, e, next) => {
    const roda = async (argv: string[]) => {
      try {
        return await $.process.run(argv, { timeoutMs: 30_000 })
      } catch {
        return null // o comando não existe nesta máquina, ou não respondeu
      }
    }

    // agy é opcional: procura no PATH e nas pastas padrão dos instaladores
    const agy = async (): Promise<Grupo[]> => {
      const local = await $.env.get('LOCALAPPDATA')
      const home = await $.env.get('HOME')
      const caminhos = ['agy', local && `${local}\\agy\\bin\\agy.exe`, home && `${home}/.local/bin/agy`]
      for (const caminho of caminhos) {
        if (!caminho) continue
        const r = await roda([caminho, 'usage'])
        if (!r) continue
        const grupos = r.exitCode === 0 ? doAgy(r.stdout, textos.semana) : []
        return grupos.length ? grupos : [{ nome: 'agy', cor: '#4285f4', barras: [] }]
      }
      return []
    }

    const extra = async (): Promise<Grupo[]> => {
      // shortcut: separa por espaço, sem aspas; para caminhos com espaço, usar um script no PATH
      const argv = String(options.extra ?? '').split(' ').filter(Boolean)
      if (!argv.length) return []
      const r = await roda(argv)
      const grupos =
        r?.exitCode === 0
          ? agrupa(colunas(r.stdout).map(([n = '', j = '', p = '', c]) => [n, j, p, c?.trim() || '#a78bfa']))
          : []
      return grupos.length ? grupos : [{ nome: 'extra', cor: '#a78bfa', barras: [] }]
    }

    const atualiza = async () => {
      const lidas = [...(await agy()), ...(await extra())]
      await update($, outras, () => lidas)
    }

    const inicio = await next(e)
    const escolhido = String(options.idioma ?? 'auto')
    const doApp = String((await $.settings.read()).language ?? '')
    textos =
      TEXTOS[idiomaDe(escolhido, doApp, (await $.env.get('LANG')) ?? '', Intl.DateTimeFormat().resolvedOptions().locale)]

    const meu = doClaude((await $.session.usage()).rateLimits, textos)
    if (meu) await update($, claude, () => meu)
    void atualiza()
    $.clock.every(CINCO_MIN, () => void atualiza())
    return inicio
  })

  on('session.measure', async ($, e, next) => {
    const meu = doClaude(e.rateLimits, textos)
    if (meu) await update($, claude, () => meu)
    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    const meu = await read($, claude)
    const todos = [...(meu ? [meu] : []), ...(await read($, outras))]
    if (e.props.hasSurvey || !todos.length) return next(e)

    const { Box, Text } = $.ui.resolve(e)
    const Svg = e.surface === 'terminal' ? null : $.ui.resolve(e).Svg

    return (
      <Box gap="lg" flexWrap="wrap">
        {todos.map(g => (
          <Box flexDirection="column">
            <Text bold color={g.cor}>
              {g.nome}
            </Text>
            {g.barras.length === 0 && <Text dimColor>{textos.fora}</Text>}
            {g.barras.map(b => (
              <Box gap="sm" alignItems="center">
                <Box width={7}>
                  <Text dimColor>{b.rotulo}</Text>
                </Box>
                {Svg ? (
                  <Svg source={pilula(b.resta, g.cor)} alt={`${g.nome} ${b.rotulo} ${b.resta}%`} width={112} height={8} />
                ) : (
                  // o terminal não desenha SVG
                  <Box width={16} height={1} backgroundColor="userMessageBackground">
                    <Box width={`${b.resta}%`} height={1} backgroundColor={g.cor} />
                  </Box>
                )}
                <Text dimColor={b.resta > 20} color={b.resta > 20 ? undefined : 'error'}>{`${b.resta}%`}</Text>
              </Box>
            ))}
          </Box>
        ))}
      </Box>
    )
  })
}
