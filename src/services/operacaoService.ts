import {
  AGENDAMENTOS, CHAMADAS, CONTAS, ESTOQUE, HOJE, MOVIMENTOS_CONTROLADOS, ORDENS_HIGIENIZACAO, PASSAGENS_PLANTAO,
} from '@/mock/operacao'
import { ATENDIMENTOS, PACIENTES } from '@/mock/pacientes'
import { LEITOS } from '@/mock/leitos'
import type {
  Agendamento, ChamadaPainel, ContaFaturamento, LoteEstoque, MovimentoControlado, OrdemHigienizacao, PassagemPlantao, Paciente,
} from '@/types'

const delay = (ms = 120) => new Promise((resolve) => setTimeout(resolve, ms))
const uid = (p: string) => `${p}-${Math.random().toString(36).slice(2, 8)}`
const agoraIso = () => new Date('2026-09-25T12:00:00').toISOString()

// Canal de "tempo real" entre abas (painel da TV ↔ tela de chamada). No
// backend real seria WebSocket/STOMP ou SSE; aqui o BroadcastChannel simula.
export const CANAL_PAINEL = 'prontuario:painel-chamada'
const STORAGE_CHAMADAS = 'prontuario:chamadas'

/** Nome exibido no painel público: nome social quando houver, sobrenome abreviado. */
export function nomeParaPainel(p: Paciente): string {
  const base = (p.nomeSocial || p.nome).trim().split(/\s+/)
  return base.length > 1 ? `${base[0]} ${base[1][0]}.` : base[0]
}

export const operacaoService = {
  // ---- Agenda ---------------------------------------------------------------
  async listarAgenda(): Promise<Agendamento[]> {
    await delay()
    return AGENDAMENTOS
  },
  async agendar(dados: Omit<Agendamento, 'id' | 'status'>): Promise<Agendamento> {
    await delay(250)
    const conflito = AGENDAMENTOS.find((a) => a.profissional === dados.profissional && a.data === dados.data && a.hora === dados.hora && a.status !== 'cancelado')
    if (conflito) throw new Error(`Horário ${dados.hora} já ocupado na agenda de ${dados.profissional}.`)
    const ag: Agendamento = { ...dados, id: uid('ag'), status: 'agendado' }
    AGENDAMENTOS.push(ag)
    return ag
  },
  async alterarStatusAgendamento(id: string, status: Agendamento['status']): Promise<void> {
    await delay(80)
    const ag = AGENDAMENTOS.find((a) => a.id === id)
    if (ag) ag.status = status
  },

  // ---- Fila / painel de chamada -------------------------------------------
  listarChamadas(): ChamadaPainel[] {
    try {
      const raw = localStorage.getItem(STORAGE_CHAMADAS)
      if (raw) return JSON.parse(raw)
    } catch { /* armazenamento indisponível: usa o mock */ }
    return [...CHAMADAS]
  },
  chamar(dados: Omit<ChamadaPainel, 'id' | 'em'>): ChamadaPainel {
    const chamada: ChamadaPainel = { ...dados, id: uid('ch'), em: new Date().toISOString() }
    const todas = [chamada, ...this.listarChamadas()].slice(0, 30)
    try { localStorage.setItem(STORAGE_CHAMADAS, JSON.stringify(todas)) } catch { /* ignore */ }
    try { const bc = new BroadcastChannel(CANAL_PAINEL); bc.postMessage(chamada); bc.close() } catch { /* ignore */ }
    return chamada
  },
  proximaSenha(prioridade: ChamadaPainel['prioridade']): string {
    const prefixo = prioridade === 'emergencia' ? 'E' : prioridade === 'preferencial' ? 'P' : 'N'
    const usados = this.listarChamadas().filter((c) => c.senha.startsWith(prefixo)).length
    return `${prefixo}${String(46 + usados).padStart(3, '0')}`
  },

  // ---- Farmácia --------------------------------------------------------------
  async listarEstoque(): Promise<LoteEstoque[]> {
    await delay()
    return ESTOQUE
  },
  async listarMovimentosControlados(): Promise<MovimentoControlado[]> {
    await delay()
    return MOVIMENTOS_CONTROLADOS
  },
  async dispensar(loteId: string, quantidade: number, pacienteId: string, responsavel: string, receitaNumero?: string): Promise<void> {
    await delay(150)
    const lote = ESTOQUE.find((l) => l.id === loteId)
    if (!lote) throw new Error('Lote não encontrado.')
    if (lote.validade < HOJE) throw new Error(`Lote ${lote.lote} vencido — dispensação bloqueada.`)
    if (lote.quantidade < quantidade) throw new Error('Quantidade insuficiente em estoque.')
    if (lote.controlado && !receitaNumero?.trim()) throw new Error('Medicamento controlado (Portaria 344/98) exige número da notificação/receita.')
    lote.quantidade -= quantidade
    if (lote.controlado) {
      MOVIMENTOS_CONTROLADOS.unshift({ id: uid('mv'), data: HOJE, medicamento: lote.medicamento, lote: lote.lote, tipo: 'dispensacao', quantidade, pacienteId, receitaNumero, responsavel })
    }
  },

  // ---- Faturamento -----------------------------------------------------------
  async listarContas(): Promise<ContaFaturamento[]> {
    await delay()
    return CONTAS
  },
  async alterarStatusConta(id: string, status: ContaFaturamento['status']): Promise<void> {
    await delay(100)
    const c = CONTAS.find((x) => x.id === id)
    if (c) c.status = status
  },

  // ---- Passagem de plantão ----------------------------------------------------
  async listarPlantoes(categoria?: PassagemPlantao['categoria']): Promise<PassagemPlantao[]> {
    await delay()
    return PASSAGENS_PLANTAO.filter((p) => !categoria || p.categoria === categoria)
  },
  async registrarPlantao(p: Omit<PassagemPlantao, 'id'>): Promise<PassagemPlantao> {
    await delay(200)
    const novo = { ...p, id: uid('pp') }
    PASSAGENS_PLANTAO.unshift(novo)
    return novo
  },
  /** O aceite só vale entre profissionais da mesma categoria (médico ↔ médico, enfermagem ↔ enfermagem). */
  async receberPlantao(id: string, recebidoPor: string, categoriaDoReceptor: PassagemPlantao['categoria'], sintese?: string): Promise<void> {
    await delay(80)
    const p = PASSAGENS_PLANTAO.find((x) => x.id === id)
    if (!p) return
    if (p.categoria !== categoriaDoReceptor) throw new Error('Esta passagem só pode ser recebida por um profissional da mesma categoria.')
    if (p.entreguePor === recebidoPor) throw new Error('Quem entrega o plantão não pode recebê-lo — o aceite deve ser do profissional que assume.')
    p.recebidoPor = recebidoPor; p.recebidoEm = agoraIso()
    if (sintese && p.itensMedicos) p.itensMedicos.forEach((i) => { i.sintese = sintese })
  },

  // ---- Higienização de leitos ---------------------------------------------
  async listarHigienizacoes(): Promise<OrdemHigienizacao[]> {
    await delay()
    return ORDENS_HIGIENIZACAO
  },
  async avancarHigienizacao(id: string, responsavel: string): Promise<void> {
    await delay(80)
    const o = ORDENS_HIGIENIZACAO.find((x) => x.id === id)
    if (!o) return
    if (!o.iniciadaEm) { o.iniciadaEm = agoraIso(); o.responsavel = responsavel; return }
    if (!o.concluidaEm) {
      o.concluidaEm = agoraIso()
      const leito = LEITOS.find((l) => l.id === o.leitoId)
      if (leito) { leito.status = 'livre'; leito.statusDesde = o.concluidaEm }
    }
  },
  /** Libera o leito (alta/transferência) e abre automaticamente a ordem de limpeza terminal. */
  async liberarLeito(leitoId: string): Promise<OrdemHigienizacao> {
    await delay(100)
    const leito = LEITOS.find((l) => l.id === leitoId)
    if (leito) { leito.status = 'higienizacao'; leito.pacienteId = undefined; leito.statusDesde = agoraIso() }
    const ordem: OrdemHigienizacao = { id: uid('oh'), leitoId, tipo: 'terminal', abertaEm: agoraIso() }
    ORDENS_HIGIENIZACAO.unshift(ordem)
    return ordem
  },

  // ---- Indicadores assistenciais --------------------------------------------
  async indicadoresAssistenciais() {
    await delay()
    const minutos = (a?: string, b?: string) => (a && b ? (new Date(b).getTime() - new Date(a).getTime()) / 60000 : null)
    const portaTriagem = ATENDIMENTOS.map((a) => minutos(a.dataEntrada, a.horaTriagem)).filter((x): x is number => x !== null && x >= 0)
    const portaMedico = ATENDIMENTOS.map((a) => minutos(a.dataEntrada, a.horaPrimeiroAtendimentoMedico)).filter((x): x is number => x !== null && x >= 0)
    const media = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : 0)
    const internacoes = ATENDIMENTOS.filter((a) => a.internacao)
    const permanencias = internacoes.map((a) => {
      const fim = a.alta ? `${a.alta.data}T${a.alta.hora}` : `${HOJE}T12:00:00`
      return (new Date(fim).getTime() - new Date(a.internacao!.dataEntrada).getTime()) / 86_400_000
    })
    const ocupados = LEITOS.filter((l) => l.status === 'ocupado').length
    const operacionais = LEITOS.filter((l) => l.status !== 'bloqueado' && l.status !== 'manutencao').length
    const tempoHig = media(ORDENS_HIGIENIZACAO.map((o) => minutos(o.abertaEm, o.concluidaEm)).filter((x): x is number => x !== null))
    const ocupacao = Math.round((ocupados / Math.max(1, operacionais)) * 100)
    return {
      portaTriagemMin: media(portaTriagem),
      portaMedicoMin: media(portaMedico),
      taxaOcupacao: ocupacao,
      mediaPermanenciaDias: Math.round((permanencias.reduce((s, x) => s + x, 0) / Math.max(1, permanencias.length)) * 10) / 10,
      giroLeito: Math.round((internacoes.length / Math.max(1, LEITOS.length)) * 100) / 100,
      tempoMedioHigienizacaoMin: tempoHig,
      // Indicadores de segurança: no protótipo vêm de notificações mockadas.
      readmissao30d: 6.2,
      quedasPor1000: 1.4,
      lppIncidencia: 3.1,
      infeccaoCVCPor1000: 2.2,
      triagensForaDoTempo: 3,
      serie: {
        portaMedico: [{ mes: 'Abr', v: 48 }, { mes: 'Mai', v: 44 }, { mes: 'Jun', v: 41 }, { mes: 'Jul', v: 39 }, { mes: 'Ago', v: 36 }, { mes: 'Set', v: media(portaMedico) || 33 }],
        ocupacao: [{ mes: 'Abr', v: 78 }, { mes: 'Mai', v: 82 }, { mes: 'Jun', v: 85 }, { mes: 'Jul', v: 88 }, { mes: 'Ago', v: 84 }, { mes: 'Set', v: ocupacao }],
      },
    }
  },

  pacientePorId(id: string): Paciente | undefined {
    return PACIENTES.find((p) => p.id === id)
  },
}
