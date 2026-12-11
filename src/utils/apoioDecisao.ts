import type { AssinaturaSimulada, ItemPrescricao, Paciente } from '@/types'

// ===========================================================================
// Suporte à decisão clínica na prescrição (CDS) — base de conhecimento
// mínima embutida para demonstração. Em produção viria de uma base como
// Micromedex / Medscape / bulário ANVISA.
// ===========================================================================

export type SeveridadeAlerta = 'bloqueante' | 'grave' | 'moderado' | 'informativo'

export interface AlertaPrescricao {
  id: string
  tipo: 'alergia' | 'interacao' | 'dose' | 'duplicidade' | 'alta_vigilancia' | 'antimicrobiano' | 'gestacao' | 'renal'
  severidade: SeveridadeAlerta
  mensagem: string
  itemIds: string[]
}

const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase()

/** Princípio ativo → grupo/classe (para alergia cruzada e duplicidade). */
const CLASSES: Record<string, string[]> = {
  dipirona: ['pirazolona', 'aine'], metamizol: ['pirazolona', 'aine'],
  ibuprofeno: ['aine'], cetoprofeno: ['aine'], diclofenaco: ['aine'], cetorolaco: ['aine'], aas: ['aine', 'antiagregante'],
  paracetamol: ['analgesico'],
  amoxicilina: ['penicilina', 'betalactamico'], ampicilina: ['penicilina', 'betalactamico'], penicilina: ['penicilina', 'betalactamico'],
  'piperacilina': ['penicilina', 'betalactamico'],
  ceftriaxona: ['cefalosporina', 'betalactamico'], cefalexina: ['cefalosporina', 'betalactamico'], cefazolina: ['cefalosporina', 'betalactamico'], cefepime: ['cefalosporina', 'betalactamico'],
  meropenem: ['carbapenem', 'betalactamico'],
  azitromicina: ['macrolideo'], claritromicina: ['macrolideo'],
  ciprofloxacino: ['quinolona'], levofloxacino: ['quinolona'],
  vancomicina: ['glicopeptideo'],
  sulfametoxazol: ['sulfa'],
  morfina: ['opioide'], tramadol: ['opioide'], fentanil: ['opioide'], codeina: ['opioide'],
  diazepam: ['benzodiazepinico'], midazolam: ['benzodiazepinico'], clonazepam: ['benzodiazepinico'],
  heparina: ['anticoagulante'], enoxaparina: ['anticoagulante'], varfarina: ['anticoagulante'],
  insulina: ['insulina'],
  'cloreto de potassio': ['eletrolito_concentrado'],
  omeprazol: ['ibp'], pantoprazol: ['ibp'],
  losartana: ['bra'], enalapril: ['ieca'], captopril: ['ieca'],
  espironolactona: ['diuretico_poupador_k'],
  metformina: ['biguanida'], sinvastatina: ['estatina'],
}

const ANTIMICROBIANOS = ['penicilina', 'cefalosporina', 'carbapenem', 'macrolideo', 'quinolona', 'glicopeptideo', 'sulfa']
const ALTA_VIGILANCIA = ['opioide', 'insulina', 'anticoagulante', 'eletrolito_concentrado', 'benzodiazepinico']

/** Grupos alérgicos com reatividade cruzada conhecida. */
const ALERGIA_CRUZADA: Record<string, string[]> = {
  penicilina: ['penicilina', 'cefalosporina', 'carbapenem'],
  pirazolona: ['pirazolona'],
  sulfa: ['sulfa'],
  aine: ['aine'],
  cefalosporina: ['cefalosporina', 'penicilina'],
}

/** Interações relevantes (par de classes/fármacos). */
const INTERACOES: { a: string; b: string; severidade: SeveridadeAlerta; mensagem: string }[] = [
  { a: 'opioide', b: 'benzodiazepinico', severidade: 'grave', mensagem: 'Opioide + benzodiazepínico: risco de depressão respiratória. Monitorar FR e SpO₂.' },
  { a: 'anticoagulante', b: 'aine', severidade: 'grave', mensagem: 'Anticoagulante + AINE: aumento importante do risco de sangramento.' },
  { a: 'anticoagulante', b: 'antiagregante', severidade: 'moderado', mensagem: 'Anticoagulante + antiagregante: risco de sangramento — confirmar indicação.' },
  { a: 'ieca', b: 'diuretico_poupador_k', severidade: 'moderado', mensagem: 'IECA + diurético poupador de potássio: risco de hipercalemia.' },
  { a: 'bra', b: 'diuretico_poupador_k', severidade: 'moderado', mensagem: 'BRA + diurético poupador de potássio: risco de hipercalemia.' },
  { a: 'bra', b: 'eletrolito_concentrado', severidade: 'moderado', mensagem: 'BRA + reposição de potássio: monitorar potássio sérico.' },
  { a: 'macrolideo', b: 'quinolona', severidade: 'grave', mensagem: 'Macrolídeo + quinolona: risco de prolongamento do intervalo QT.' },
  { a: 'macrolideo', b: 'estatina', severidade: 'moderado', mensagem: 'Macrolídeo + estatina: risco de miopatia/rabdomiólise.' },
]

/** Dose máxima diária adulto (mg) e pediátrica (mg/kg/dia). */
const DOSE_MAXIMA: Record<string, { adultoMgDia: number; pedMgKgDia?: number }> = {
  paracetamol: { adultoMgDia: 4000, pedMgKgDia: 75 },
  dipirona: { adultoMgDia: 4000, pedMgKgDia: 100 },
  ibuprofeno: { adultoMgDia: 2400, pedMgKgDia: 40 },
  ceftriaxona: { adultoMgDia: 4000, pedMgKgDia: 100 },
  amoxicilina: { adultoMgDia: 3000, pedMgKgDia: 90 },
  azitromicina: { adultoMgDia: 500, pedMgKgDia: 10 },
  morfina: { adultoMgDia: 120 },
  diazepam: { adultoMgDia: 40, pedMgKgDia: 1 },
}

/** Contraindicados/categoria X na gestação (lista ilustrativa). */
const CONTRAINDICADOS_GESTACAO = ['varfarina', 'sinvastatina', 'enalapril', 'captopril', 'losartana', 'misoprostol', 'isotretinoina']

/** Sinônimos / nomes comerciais → princípio ativo canônico. */
const SINONIMOS: Record<string, string> = {
  metamizol: 'dipirona', novalgina: 'dipirona', tylenol: 'paracetamol', acetaminofeno: 'paracetamol',
  'acido acetilsalicilico': 'aas', aspirina: 'aas', rocefin: 'ceftriaxona', clexane: 'enoxaparina', marevan: 'varfarina',
  dimorf: 'morfina', valium: 'diazepam', 'benzetacil': 'penicilina',
}

export function principioAtivo(medicamento: string): string | null {
  let n = norm(medicamento)
  for (const [sin, canon] of Object.entries(SINONIMOS)) if (n.includes(sin)) n = n.replace(sin, canon)
  const chaves = Object.keys(CLASSES).sort((a, b) => b.length - a.length)
  return chaves.find((k) => n.includes(k)) ?? null
}

export function classesDe(medicamento: string): string[] {
  const p = principioAtivo(medicamento)
  return p ? [p, ...CLASSES[p]] : []
}

export function ehAntimicrobiano(medicamento: string): boolean {
  return classesDe(medicamento).some((c) => ANTIMICROBIANOS.includes(c))
}

export function ehAltaVigilancia(medicamento: string): boolean {
  return classesDe(medicamento).some((c) => ALTA_VIGILANCIA.includes(c))
}

/** Extrai a dose em mg de textos como "750mg", "1g", "1,5 g". */
export function doseEmMg(dose: string): number | null {
  const m = norm(dose).replace(',', '.').match(/([\d.]+)\s*(mg|g|mcg)\b/)
  if (!m) return null
  const v = Number(m[1])
  return m[2] === 'g' ? v * 1000 : m[2] === 'mcg' ? v / 1000 : v
}

/** Número de administrações/dia a partir de "8/8h", "12/12h", "3x/dia", "24/24h". */
export function vezesPorDia(frequencia: string): number | null {
  const f = norm(frequencia)
  const h = f.match(/(\d+)\s*\/\s*(\d+)\s*h/)
  if (h) return Math.max(1, Math.round(24 / Number(h[2])))
  const x = f.match(/(\d+)\s*x/)
  if (x) return Number(x[1])
  if (/unica|dose unica|agora/.test(f)) return 1
  return null
}

export interface ContextoPaciente {
  paciente: Paciente
  idadeAnos: number
  pesoKg?: number
}

export function verificarPrescricao(itens: ItemPrescricao[], ctx: ContextoPaciente): AlertaPrescricao[] {
  const alertas: AlertaPrescricao[] = []
  const meds = itens.filter((i) => (i.categoria ?? 'medicamento') === 'medicamento' && i.medicamento.trim())
  let seq = 0
  const add = (a: Omit<AlertaPrescricao, 'id'>) => alertas.push({ ...a, id: `cds-${++seq}` })

  // 1. Alergia (direta e cruzada)
  for (const item of meds) {
    const classesItem = classesDe(item.medicamento)
    for (const alergia of ctx.paciente.resumoClinico.alergias.filter((a) => a.tipo === 'medicamento')) {
      const classesAlergia = classesDe(alergia.substancia)
      const direta = norm(item.medicamento).includes(norm(alergia.substancia)) || (!!classesAlergia[0] && classesAlergia[0] === classesItem[0])
      const cruzada = !direta && classesAlergia.slice(1).some((ca) => (ALERGIA_CRUZADA[ca] ?? []).some((g) => classesItem.includes(g)))
      if (direta) {
        add({ tipo: 'alergia', severidade: 'bloqueante', itemIds: [item.id], mensagem: `ALERGIA: paciente alérgico a ${alergia.substancia} (${alergia.reacao}). ${item.medicamento} não deve ser prescrito.` })
      } else if (cruzada) {
        // Reatividade entre AINEs é menos frequente que entre betalactâmicos.
        const viaAine = !classesAlergia.slice(1).some((ca) => ca !== 'aine' && (ALERGIA_CRUZADA[ca] ?? []).some((g) => classesItem.includes(g)))
        add({ tipo: 'alergia', severidade: alergia.gravidade === 'grave' && !viaAine ? 'grave' : 'moderado', itemIds: [item.id], mensagem: `Possível reação cruzada: ${item.medicamento} pertence a classe relacionada a ${alergia.substancia} (${alergia.reacao}).` })
      }
    }
  }

  // 2. Interações (incluindo medicamentos de uso contínuo do paciente)
  const continuos = ctx.paciente.resumoClinico.medicamentosEmUso.map((m) => ({ id: `cont-${m.id}`, nome: `${m.nome} (uso contínuo)` }))
  const todos = [...meds.map((m) => ({ id: m.id, nome: m.medicamento })), ...continuos]
  for (let i = 0; i < todos.length; i++) {
    for (let j = i + 1; j < todos.length; j++) {
      if (todos[i].id.startsWith('cont-') && todos[j].id.startsWith('cont-')) continue
      const ci = classesDe(todos[i].nome)
      const cj = classesDe(todos[j].nome)
      for (const it of INTERACOES) {
        if ((ci.includes(it.a) && cj.includes(it.b)) || (ci.includes(it.b) && cj.includes(it.a))) {
          add({ tipo: 'interacao', severidade: it.severidade, itemIds: [todos[i].id, todos[j].id].filter((x) => !x.startsWith('cont-')), mensagem: `${todos[i].nome} × ${todos[j].nome}: ${it.mensagem}` })
        }
      }
    }
  }

  // 3. Duplicidade terapêutica (mesmo princípio ativo ou mesma classe principal)
  for (let i = 0; i < meds.length; i++) {
    for (let j = i + 1; j < meds.length; j++) {
      const pi = principioAtivo(meds[i].medicamento)
      const pj = principioAtivo(meds[j].medicamento)
      if (!pi || !pj) continue
      const mesmaClasse = CLASSES[pi][0] === CLASSES[pj][0] && !['analgesico'].includes(CLASSES[pi][0])
      if (pi === pj || mesmaClasse) {
        add({ tipo: 'duplicidade', severidade: 'moderado', itemIds: [meds[i].id, meds[j].id], mensagem: `Duplicidade terapêutica: ${meds[i].medicamento} e ${meds[j].medicamento} (${pi === pj ? 'mesmo princípio ativo' : `mesma classe — ${CLASSES[pi][0]}`}).` })
      }
    }
  }

  // 4. Dose máxima diária (adulto ou mg/kg/dia na pediatria)
  for (const item of meds) {
    const p = principioAtivo(item.medicamento)
    const lim = p ? DOSE_MAXIMA[p] : undefined
    const mg = doseEmMg(item.dose)
    const vezes = item.seNecessario ? (vezesPorDia(item.frequencia) ?? 4) : vezesPorDia(item.frequencia)
    if (!lim || !mg || !vezes) continue
    const totalDia = mg * vezes
    if (ctx.idadeAnos < 12 && lim.pedMgKgDia && ctx.pesoKg) {
      const maxPed = lim.pedMgKgDia * ctx.pesoKg
      if (totalDia > maxPed) add({ tipo: 'dose', severidade: 'grave', itemIds: [item.id], mensagem: `Dose pediátrica acima do máximo: ${totalDia} mg/dia para ${ctx.pesoKg} kg (máx. ${lim.pedMgKgDia} mg/kg/dia = ${Math.round(maxPed)} mg/dia).` })
    } else if (ctx.idadeAnos < 12 && !ctx.pesoKg) {
      add({ tipo: 'dose', severidade: 'moderado', itemIds: [item.id], mensagem: `Paciente pediátrico sem peso registrado — não é possível validar a dose de ${item.medicamento}.` })
    } else if (totalDia > lim.adultoMgDia) {
      add({ tipo: 'dose', severidade: 'grave', itemIds: [item.id], mensagem: `Dose diária acima do máximo: ${item.medicamento} ${totalDia} mg/dia (máx. ${lim.adultoMgDia} mg/dia).` })
    }
    if (ctx.idadeAnos >= 65 && p && ['diazepam', 'morfina'].includes(p)) {
      add({ tipo: 'dose', severidade: 'informativo', itemIds: [item.id], mensagem: `Idoso (${ctx.idadeAnos} anos): ${item.medicamento} consta nos Critérios de Beers — considerar redução de dose.` })
    }
  }

  // 5. Gestação
  if (ctx.paciente.gestante) {
    for (const item of meds) {
      const p = principioAtivo(item.medicamento)
      if (p && CONTRAINDICADOS_GESTACAO.includes(p)) add({ tipo: 'gestacao', severidade: 'grave', itemIds: [item.id], mensagem: `Paciente gestante: ${item.medicamento} é contraindicado/categoria X na gestação.` })
    }
  }

  // 6. Alta vigilância → dupla checagem; antimicrobiano → justificativa CCIH
  for (const item of meds) {
    if (ehAltaVigilancia(item.medicamento)) add({ tipo: 'alta_vigilancia', severidade: 'informativo', itemIds: [item.id], mensagem: `${item.medicamento} é medicamento de alta vigilância (MAV): exige dupla checagem na administração.` })
    if (ehAntimicrobiano(item.medicamento) && !item.justificativaAntimicrobiano?.trim()) add({ tipo: 'antimicrobiano', severidade: 'moderado', itemIds: [item.id], mensagem: `${item.medicamento} é antimicrobiano: informe a justificativa (exigência da CCIH).` })
  }

  const ordem: SeveridadeAlerta[] = ['bloqueante', 'grave', 'moderado', 'informativo']
  return alertas.sort((a, b) => ordem.indexOf(a.severidade) - ordem.indexOf(b.severidade))
}

export const SEVERIDADE_META: Record<SeveridadeAlerta, { label: string; tone: 'critical' | 'warning' | 'info' }> = {
  bloqueante: { label: 'Bloqueante', tone: 'critical' },
  grave: { label: 'Grave', tone: 'critical' },
  moderado: { label: 'Moderado', tone: 'warning' },
  informativo: { label: 'Informativo', tone: 'info' },
}

// ===========================================================================
// Assinatura SIMULADA. Gera um "hash" determinístico só para exibição —
// NÃO é assinatura digital ICP-Brasil e não tem valor legal.
// ===========================================================================

export function gerarHashSimulado(conteudo: string): string {
  let h = 2166136261
  for (let i = 0; i < conteudo.length; i++) {
    h ^= conteudo.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  const hex = (h >>> 0).toString(16).toUpperCase().padStart(8, '0')
  return `SIM-${hex.slice(0, 4)}-${hex.slice(4)}`
}

export function assinarSimulado(conteudo: string, por: string, registro?: string): AssinaturaSimulada {
  return { por, registro, em: new Date('2026-09-25T12:00:00').toISOString(), hash: gerarHashSimulado(`${por}|${conteudo}`) }
}
