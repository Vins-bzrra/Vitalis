import type { Atendimento, Paciente } from '@/types'
import { calcularIdade } from '@/utils/formatters'
import { escorePrincipal } from '@/utils/escoresClinicos'

// ===========================================================================
// Resumo automático do atendimento — gerado por REGRAS a partir dos dados
// estruturados (sem IA no protótipo). Serve de rascunho para a evolução e
// para o sumário de alta; o profissional sempre revisa antes de assinar.
// Em produção, este ponto seria substituído por um LLM com revisão humana.
// ===========================================================================

const dataBr = (d: string) => d.slice(0, 10).split('-').reverse().join('/')

export function resumoClinico(p: Paciente, a: Atendimento): string {
  const idade = calcularIdade(p.dataNascimento)
  const linhas: string[] = []
  linhas.push(`${p.nome}, ${idade} anos, ${p.sexo.toLowerCase()}. Entrada em ${dataBr(a.dataEntrada)} — ${a.motivoEntrada}.`)
  if (p.resumoClinico.comorbidades.length) linhas.push(`Comorbidades: ${p.resumoClinico.comorbidades.map((c) => c.nome).join(', ')}.`)
  if (p.resumoClinico.alergias.length) linhas.push(`Alergias: ${p.resumoClinico.alergias.map((x) => `${x.substancia} (${x.reacao})`).join(', ')}.`)
  const diag = a.diagnosticos.map((d) => `${d.nome} (${d.cid}${d.tipo === 'hipotese' ? ', hipótese' : ''})`)
  if (diag.length) linhas.push(`Diagnósticos: ${diag.join('; ')}.`)

  const t = a.triagens.at(-1)
  if (t) {
    const v = t.vitais
    const e = escorePrincipal(v, idade)
    linhas.push(`Últimos sinais vitais (${dataBr(t.data)} ${t.hora}): PA ${v.pressaoArterial}, FC ${v.frequenciaCardiaca}, FR ${v.frequenciaRespiratoria}, SpO₂ ${v.saturacao}%, T ${v.temperatura} °C${e ? ` — ${e.nome} ${e.total}` : ''}.`)
  }

  const exAlterados = a.exames.flatMap((x) => (x.resultados ?? []).filter((r) => r.alterado).map((r) => `${r.parametro} ${r.valor}${r.unidade ? ` ${r.unidade}` : ''}${r.critico ? ' (crítico)' : ''}`))
  if (exAlterados.length) linhas.push(`Exames alterados: ${exAlterados.join(', ')}.`)
  const laudos = a.exames.filter((x) => x.laudo).map((x) => `${x.nome}: ${x.laudo}`)
  if (laudos.length) linhas.push(`Imagem: ${laudos.join(' ')}`)
  const pendentes = a.exames.filter((x) => x.status === 'solicitado' || x.status === 'aguardando_realizacao').map((x) => x.nome)
  if (pendentes.length) linhas.push(`Exames pendentes: ${pendentes.join(', ')}.`)

  const ativa = a.prescricoes.find((x) => x.status === 'ativa')
  if (ativa) linhas.push(`Em uso: ${ativa.itens.filter((i) => (i.categoria ?? 'medicamento') === 'medicamento').map((i) => `${i.medicamento} ${i.dose} ${i.frequencia}`).join('; ')}.`)
  const disp = (a.dispositivos ?? []).filter((d) => !d.removidoEm).map((d) => d.tipo)
  if (disp.length) linhas.push(`Dispositivos: ${disp.join(', ')}.`)
  if (a.internacao) linhas.push(`Internado(a) desde ${dataBr(a.internacao.dataEntrada)} em ${p.setorAtual ?? a.setor}${p.leitoAtual ? ` (leito ${p.leitoAtual})` : ''}.`)
  if (p.diretivas?.ordemNaoReanimar) linhas.push('ATENÇÃO: ordem de não reanimar registrada.')
  return linhas.join('\n')
}

export function resumoAlta(p: Paciente, a: Atendimento): { resumo: string; procedimentos: string[]; exames: string[]; medicamentos: string[] } {
  return {
    resumo: resumoClinico(p, a),
    procedimentos: (a.dispositivos ?? []).map((d) => `${d.tipo} — ${d.local}`),
    exames: a.exames.filter((x) => x.status === 'resultado_disponivel' || x.status === 'resultado_critico').map((x) => x.nome),
    medicamentos: a.prescricoes.find((x) => x.status === 'ativa')?.itens.filter((i) => (i.categoria ?? 'medicamento') === 'medicamento').map((i) => i.medicamento) ?? [],
  }
}
