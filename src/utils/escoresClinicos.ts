import type { SinaisVitais } from '@/types'

// ===========================================================================
// Escores de deterioração clínica e escalas assistenciais.
// Implementação simplificada para o protótipo — os pontos de corte seguem
// NEWS2 (Royal College of Physicians, 2017), MEWS e PEWS de Brighton. Não
// substitui o julgamento clínico nem um motor validado.
// ===========================================================================

export type NivelAlerta = 'baixo' | 'medio' | 'alto'

export interface ResultadoEscore {
  nome: string
  total: number
  nivel: NivelAlerta
  recomendacao: string
  componentes: { parametro: string; pontos: number }[]
}

export function pressaoSistolica(pa: string): number | null {
  const m = pa?.match(/(\d{2,3})\s*[/x]\s*(\d{2,3})/)
  return m ? Number(m[1]) : null
}

export function pressaoDiastolica(pa: string): number | null {
  const m = pa?.match(/(\d{2,3})\s*[/x]\s*(\d{2,3})/)
  return m ? Number(m[2]) : null
}

/** Pressão arterial média = (PAS + 2×PAD) / 3 */
export function calcularPAM(pa: string): number | null {
  const s = pressaoSistolica(pa)
  const d = pressaoDiastolica(pa)
  return s && d ? Math.round((s + 2 * d) / 3) : null
}

export function calcularIMC(peso?: number, altura?: number): number | null {
  if (!peso || !altura) return null
  return Math.round((peso / (altura * altura)) * 10) / 10
}

export function totalGlasgow(g?: { ocular: number; verbal: number; motora: number }): number | null {
  return g ? g.ocular + g.verbal + g.motora : null
}

/** Converte Glasgow/AVPU/texto livre em "alerta" (A) ou alteração (CVPU). */
function consciente(v: Partial<SinaisVitais>): boolean {
  if (v.avpu) return v.avpu === 'A'
  const gcs = totalGlasgow(v.glasgow)
  if (gcs !== null) return gcs === 15
  return !v.nivelConsciencia || /alert/i.test(v.nivelConsciencia)
}

function faixa(valor: number, regras: [(v: number) => boolean, number][]): number {
  for (const [teste, pts] of regras) if (teste(valor)) return pts
  return 0
}

export function calcularNEWS2(v: Partial<SinaisVitais>): ResultadoEscore | null {
  const pas = v.pressaoArterial ? pressaoSistolica(v.pressaoArterial) : null
  if (!v.frequenciaRespiratoria || !v.saturacao || !v.frequenciaCardiaca || !v.temperatura || !pas) return null

  const comps = [
    { parametro: 'Frequência respiratória', pontos: faixa(v.frequenciaRespiratoria, [[(x) => x <= 8, 3], [(x) => x <= 11, 1], [(x) => x <= 20, 0], [(x) => x <= 24, 2], [() => true, 3]]) },
    { parametro: 'SpO₂ (escala 1)', pontos: faixa(v.saturacao, [[(x) => x <= 91, 3], [(x) => x <= 93, 2], [(x) => x <= 95, 1], [() => true, 0]]) },
    { parametro: 'Oxigênio suplementar', pontos: v.suporteO2 && v.suporteO2 !== 'ar_ambiente' ? 2 : 0 },
    { parametro: 'Pressão sistólica', pontos: faixa(pas, [[(x) => x <= 90, 3], [(x) => x <= 100, 2], [(x) => x <= 110, 1], [(x) => x <= 219, 0], [() => true, 3]]) },
    { parametro: 'Frequência cardíaca', pontos: faixa(v.frequenciaCardiaca, [[(x) => x <= 40, 3], [(x) => x <= 50, 1], [(x) => x <= 90, 0], [(x) => x <= 110, 1], [(x) => x <= 130, 2], [() => true, 3]]) },
    { parametro: 'Consciência', pontos: consciente(v) ? 0 : 3 },
    { parametro: 'Temperatura', pontos: faixa(v.temperatura, [[(x) => x <= 35, 3], [(x) => x <= 36, 1], [(x) => x <= 38, 0], [(x) => x <= 39, 1], [() => true, 2]]) },
  ]
  const total = comps.reduce((s, c) => s + c.pontos, 0)
  const algumTres = comps.some((c) => c.pontos === 3)
  const nivel: NivelAlerta = total >= 7 ? 'alto' : total >= 5 || algumTres ? 'medio' : 'baixo'
  const recomendacao = {
    alto: 'Resposta de emergência: avaliação médica imediata e considerar UTI. Monitorização contínua.',
    medio: 'Resposta urgente: avaliação médica em até 1h. Sinais vitais no mínimo de 1/1h.',
    baixo: total > 0 ? 'Avaliação pela enfermagem. Sinais vitais no mínimo de 4/4h.' : 'Manter rotina — sinais vitais a cada 12h.',
  }[nivel]
  return { nome: 'NEWS2', total, nivel, recomendacao, componentes: comps }
}

export function calcularMEWS(v: Partial<SinaisVitais>): ResultadoEscore | null {
  const pas = v.pressaoArterial ? pressaoSistolica(v.pressaoArterial) : null
  if (!v.frequenciaRespiratoria || !v.frequenciaCardiaca || !v.temperatura || !pas) return null
  const avpuPts = v.avpu ? { A: 0, V: 1, P: 2, U: 3 }[v.avpu] : consciente(v) ? 0 : 1
  const comps = [
    { parametro: 'Pressão sistólica', pontos: faixa(pas, [[(x) => x <= 70, 3], [(x) => x <= 80, 2], [(x) => x <= 100, 1], [(x) => x <= 199, 0], [() => true, 2]]) },
    { parametro: 'Frequência cardíaca', pontos: faixa(v.frequenciaCardiaca, [[(x) => x < 40, 2], [(x) => x <= 50, 1], [(x) => x <= 100, 0], [(x) => x <= 110, 1], [(x) => x <= 129, 2], [() => true, 3]]) },
    { parametro: 'Frequência respiratória', pontos: faixa(v.frequenciaRespiratoria, [[(x) => x < 9, 2], [(x) => x <= 14, 0], [(x) => x <= 20, 1], [(x) => x <= 29, 2], [() => true, 3]]) },
    { parametro: 'Temperatura', pontos: faixa(v.temperatura, [[(x) => x < 35, 2], [(x) => x <= 38.4, 0], [() => true, 2]]) },
    { parametro: 'AVPU', pontos: avpuPts },
  ]
  const total = comps.reduce((s, c) => s + c.pontos, 0)
  const nivel: NivelAlerta = total >= 5 ? 'alto' : total >= 3 ? 'medio' : 'baixo'
  return {
    nome: 'MEWS', total, nivel, componentes: comps,
    recomendacao: nivel === 'alto' ? 'Acionar equipe de resposta rápida.' : nivel === 'medio' ? 'Comunicar médico e reavaliar em 1h.' : 'Manter monitorização de rotina.',
  }
}

/** PEWS simplificado (comportamento + cardiovascular + respiratório) — pediatria. */
export function calcularPEWS(v: Partial<SinaisVitais>, idadeAnos: number): ResultadoEscore | null {
  if (!v.frequenciaCardiaca || !v.frequenciaRespiratoria) return null
  const fcMax = idadeAnos < 1 ? 160 : idadeAnos < 5 ? 140 : idadeAnos < 12 ? 120 : 100
  const frMax = idadeAnos < 1 ? 50 : idadeAnos < 5 ? 40 : idadeAnos < 12 ? 30 : 20
  const comps = [
    { parametro: 'Comportamento', pontos: consciente(v) ? 0 : v.avpu === 'U' ? 3 : 2 },
    { parametro: 'Cardiovascular', pontos: v.frequenciaCardiaca > fcMax + 30 ? 3 : v.frequenciaCardiaca > fcMax + 20 ? 2 : v.frequenciaCardiaca > fcMax ? 1 : 0 },
    { parametro: 'Respiratório', pontos: (v.saturacao ?? 100) < 90 ? 3 : v.frequenciaRespiratoria > frMax + 20 ? 3 : v.frequenciaRespiratoria > frMax + 10 ? 2 : v.frequenciaRespiratoria > frMax ? 1 : 0 },
  ]
  const total = comps.reduce((s, c) => s + c.pontos, 0)
  const nivel: NivelAlerta = total >= 5 ? 'alto' : total >= 3 ? 'medio' : 'baixo'
  return {
    nome: 'PEWS', total, nivel, componentes: comps,
    recomendacao: nivel === 'alto' ? 'Avaliação médica imediata.' : nivel === 'medio' ? 'Comunicar médico e reavaliar em 30–60 min.' : 'Manter rotina.',
  }
}

/** Escolhe o escore adequado à idade e devolve o principal. */
export function escorePrincipal(v: Partial<SinaisVitais>, idadeAnos: number): ResultadoEscore | null {
  if (idadeAnos < 16) return calcularPEWS(v, idadeAnos)
  return calcularNEWS2(v)
}

export const NIVEL_ALERTA_META: Record<NivelAlerta, { label: string; tone: 'success' | 'warning' | 'critical' }> = {
  baixo: { label: 'Risco baixo', tone: 'success' },
  medio: { label: 'Risco médio', tone: 'warning' },
  alto: { label: 'Risco alto', tone: 'critical' },
}

// ---- Escalas de enfermagem -------------------------------------------------

export function classificarBraden(total: number): { label: string; tone: string } {
  if (total <= 9) return { label: 'Risco muito alto', tone: 'critical' }
  if (total <= 12) return { label: 'Risco alto', tone: 'critical' }
  if (total <= 14) return { label: 'Risco moderado', tone: 'warning' }
  if (total <= 18) return { label: 'Risco baixo', tone: 'info' }
  return { label: 'Sem risco', tone: 'success' }
}

export function classificarMorse(total: number): { label: string; tone: string } {
  if (total >= 45) return { label: 'Alto risco de queda', tone: 'critical' }
  if (total >= 25) return { label: 'Médio risco de queda', tone: 'warning' }
  return { label: 'Baixo risco de queda', tone: 'success' }
}

export function classificarFugulin(total: number): { label: string; tone: string } {
  // Faixas de Fugulin (2005): 12–17 mínimos, 18–22 intermediários,
  // 23–27 alta dependência, 28–34 semi-intensivos, ≥ 35 intensivos.
  if (total >= 35) return { label: 'Cuidados intensivos', tone: 'critical' }
  if (total >= 28) return { label: 'Semi-intensivos', tone: 'warning' }
  if (total >= 23) return { label: 'Alta dependência', tone: 'warning' }
  if (total >= 18) return { label: 'Intermediários', tone: 'info' }
  return { label: 'Cuidados mínimos', tone: 'success' }
}

export function idadeGestacional(dum: string, referencia = '2026-09-25'): { semanas: number; dias: number } | null {
  if (!dum) return null
  const diff = (new Date(referencia).getTime() - new Date(dum).getTime()) / 86_400_000
  if (diff < 0) return null
  return { semanas: Math.floor(diff / 7), dias: Math.floor(diff % 7) }
}
