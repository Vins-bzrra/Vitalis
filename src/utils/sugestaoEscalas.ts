import type { Atendimento, Paciente } from '@/types'
import { totalGlasgow } from './escoresClinicos'

export interface Sugestao { valor: number; motivo: string }
export type SugestoesEscalas = Record<'braden' | 'morse' | 'fugulin', Record<string, Sugestao>>

// Sugere descritores a partir do que o prontuário já sabe. Nunca substitui
// a avaliação: aparece como "sugerido" e o enfermeiro confirma ou corrige.
export function sugerirRespostas(p: Paciente, a: Atendimento): SugestoesEscalas {
  const s: SugestoesEscalas = { braden: {}, morse: {}, fugulin: {} }
  const v = a.triagens.at(-1)?.vitais
  const ativos = (a.dispositivos ?? []).filter((d) => !d.removidoEm)
  const tem = (...tipos: string[]) => ativos.find((d) => tipos.includes(d.tipo))
  const itens = a.prescricoes.filter((pr) => pr.status === 'ativa').flatMap((pr) => pr.itens)
  const dieta = itens.find((i) => i.categoria === 'dieta')

  // Nível de consciência (AVPU ou Glasgow)
  const gcs = v?.glasgow ? totalGlasgow(v.glasgow) : null
  const avpu = v?.avpu ?? (gcs === null ? null : gcs >= 15 ? 'A' : gcs >= 13 ? 'V' : gcs >= 9 ? 'P' : 'U')
  if (avpu) {
    const fonte = gcs !== null ? `Glasgow ${gcs}` : `AVPU "${avpu}"`
    s.braden.percepcao = { valor: { A: 4, V: 3, P: 2, U: 1 }[avpu], motivo: `${fonte} na última aferição` }
    s.fugulin.estadoMental = { valor: { A: 1, V: 2, P: 3, U: 4 }[avpu], motivo: `${fonte} na última aferição` }
    s.morse.mental = { valor: avpu === 'A' ? 0 : 15, motivo: `${fonte} na última aferição` }
  }

  // Oxigênio
  if (v?.suporteO2) {
    const mapa = { ar_ambiente: 1, cateter: 3, mascara: 3, vni: 3, iot: 4 } as const
    s.fugulin.oxigenacao = { valor: mapa[v.suporteO2], motivo: `Suporte de O2 registrado: ${v.suporteO2.replace('_', ' ')}` }
  }

  // Dispositivos
  const acesso = tem('AVP', 'CVC', 'PICC')
  s.morse.terapiaEv = acesso
    ? { valor: 20, motivo: `${acesso.tipo} ativo (${acesso.local})` }
    : { valor: 0, motivo: 'Nenhum acesso venoso ativo registrado' }
  const svd = tem('SVD')
  if (svd) s.fugulin.eliminacao = { valor: 4, motivo: `Sonda vesical de demora ativa (${svd.local})` }
  const sne = tem('SNE')
  if (sne) {
    s.fugulin.alimentacao = { valor: 3, motivo: 'Sonda enteral ativa' }
    s.braden.nutricao = { valor: 3, motivo: 'Recebe dieta enteral — confirme se atinge a meta' }
  } else if (dieta && /zero|jejum/i.test(`${dieta.medicamento} ${dieta.observacoes ?? ''}`)) {
    s.braden.nutricao = { valor: 1, motivo: `Prescrição: ${dieta.medicamento}` }
  }

  // Diagnósticos
  const nDx = a.diagnosticos.length + p.resumoClinico.comorbidades.length
  s.morse.diagnostico = { valor: nDx > 1 ? 15 : 0, motivo: `${nDx} diagnóstico(s)/comorbidade(s) no prontuário` }

  // Terapêutica
  const vasoativa = itens.find((i) => /noradrenalina|dobutamina|dopamina|vasopressina|adrenalina/i.test(i.medicamento))
  const ev = itens.filter((i) => (i.categoria ?? 'medicamento') === 'medicamento' && /^(EV|IV|endovenosa|intravenosa)/i.test(i.via))
  if (vasoativa) s.fugulin.terapeutica = { valor: 4, motivo: `Droga vasoativa prescrita: ${vasoativa.medicamento}` }
  else if (ev.length) s.fugulin.terapeutica = { valor: 2, motivo: `${ev.length} medicamento(s) EV prescrito(s)` }

  // Pele
  if (a.lesoes) {
    const n = a.lesoes.length
    s.fugulin.integridade = { valor: n === 0 ? 1 : n === 1 ? 2 : 3, motivo: n ? `${n} lesão(ões) registrada(s)` : 'Nenhuma lesão registrada' }
    if (n) s.fugulin.curativo = { valor: 2, motivo: 'Lesão com curativo registrado — confirme a frequência' }
  }
  return s
}
