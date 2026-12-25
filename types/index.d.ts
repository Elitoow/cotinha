/** Uma cota: nome, cor e uma barra por janela (rótulo, % que resta). Sem barras = indisponível. */
export type Grupo = { nome: string; cor: string; barras: { rotulo: string; resta: number }[] }

declare module 'claude-code' {
  interface PluginState {
    cotinha: { claude: Grupo | null; outras: Grupo[] }
  }
}
