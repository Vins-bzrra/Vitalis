import { AUDIT_LOG } from '@/mock/usuarios'
import type { AuditLogEntry, PerfilUsuario } from '@/types'

const delay = (ms = 80) => new Promise((resolve) => setTimeout(resolve, ms))

export interface RegistrarAuditoriaInput {
  usuario: string
  perfil: PerfilUsuario
  acao: string
  entidade: string
  entidadeId: string
  detalhes: string
  tipo?: AuditLogEntry['tipo']
  justificativa?: string
}

/** Infere o tipo de acesso quando o chamador não informa (estrutura LGPD). */
function inferirTipo(acao: string): AuditLogEntry['tipo'] {
  const a = acao.toLowerCase()
  if (a.includes('quebra de vidro')) return 'quebra_vidro'
  if (a.includes('negad')) return 'negado'
  if (a.includes('export') || a.includes('imprim')) return 'exportacao'
  if (a.includes('acessou') || a.includes('visualiz')) return 'visualizacao'
  if (a.includes('login')) return 'login'
  return 'alteracao'
}

export const auditService = {
  async registrar(input: RegistrarAuditoriaInput): Promise<AuditLogEntry> {
    await delay()
    const agora = new Date('2026-09-25T12:00:00')
    const entrada: AuditLogEntry = {
      id: `aud-${Math.random().toString(36).slice(2, 9)}`,
      data: agora.toISOString().slice(0, 10),
      hora: agora.toTimeString().slice(0, 5),
      ...input,
      tipo: input.tipo ?? inferirTipo(input.acao),
    }
    AUDIT_LOG.unshift(entrada)
    return entrada
  },

  async listar(): Promise<AuditLogEntry[]> {
    await delay()
    AUDIT_LOG.forEach((e) => { e.tipo ??= inferirTipo(e.acao) })
    return AUDIT_LOG
  },

  /** Quem acessou/alterou o prontuário de um paciente (relatório ao titular — LGPD art. 18). */
  async acessosDoPaciente(pacienteId: string): Promise<AuditLogEntry[]> {
    await delay()
    return AUDIT_LOG.filter((e) => e.entidadeId === pacienteId).map((e) => ({ ...e, tipo: e.tipo ?? inferirTipo(e.acao) }))
  },
}
