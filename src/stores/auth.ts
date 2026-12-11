import { defineStore } from 'pinia'
import type { PerfilUsuario, Usuario } from '@/types'
import { authService, temPermissao } from '@/services/authService'

const STORAGE_KEY = 'prontuario:usuario'

export const useAuthStore = defineStore('auth', {
  state: () => ({
    usuario: null as Usuario | null,
    carregando: false,
    erro: '' as string,
    /** Pacientes liberados por "quebra de vidro" nesta sessão (acesso de emergência auditado). */
    acessosEmergencia: [] as { pacienteId: string; justificativa: string; em: string }[],
  }),
  getters: {
    autenticado: (state) => !!state.usuario,
    perfil: (state): PerfilUsuario | null => state.usuario?.perfil ?? null,
  },
  actions: {
    restaurarSessao() {
      const raw = sessionStorage.getItem(STORAGE_KEY)
      if (raw) {
        try { this.usuario = JSON.parse(raw) } catch { /* ignore */ }
      }
    },
    async login(email: string, senha: string) {
      this.carregando = true
      this.erro = ''
      try {
        const usuario = await authService.login(email, senha)
        this.usuario = usuario
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(usuario))
        return true
      } catch (e) {
        this.erro = e instanceof Error ? e.message : 'Falha no login.'
        return false
      } finally {
        this.carregando = false
      }
    },
    async loginComoPerfil(perfil: PerfilUsuario) {
      this.carregando = true
      this.erro = ''
      try {
        const usuario = await authService.entrarComoPerfil(perfil)
        this.usuario = usuario
        sessionStorage.setItem(STORAGE_KEY, JSON.stringify(usuario))
        return true
      } catch (e) {
        this.erro = e instanceof Error ? e.message : 'Falha no login.'
        return false
      } finally {
        this.carregando = false
      }
    },
    temAcessoEmergencia(pacienteId: string): boolean {
      return this.acessosEmergencia.some((a) => a.pacienteId === pacienteId)
    },
    async quebrarVidro(pacienteId: string, nomePaciente: string, justificativa: string) {
      if (!this.usuario) return
      this.acessosEmergencia.push({ pacienteId, justificativa, em: new Date('2026-09-25T12:00:00').toISOString() })
      const { auditService } = await import('@/services/auditService')
      await auditService.registrar({
        usuario: this.usuario.nome, perfil: this.usuario.perfil, tipo: 'quebra_vidro',
        acao: 'Acesso de emergência (quebra de vidro)', entidade: 'Paciente', entidadeId: pacienteId,
        detalhes: `Acesso excepcional ao prontuário clínico de ${nomePaciente}. Requer revisão do encarregado de dados (DPO).`,
        justificativa,
      })
    },
    logout() {
      this.acessosEmergencia = []
      this.usuario = null
      sessionStorage.removeItem(STORAGE_KEY)
    },
    pode(acao: string): boolean {
      if (!this.usuario) return false
      return temPermissao(this.usuario.perfil, acao)
    },
  },
})
