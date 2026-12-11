<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { AuditLogEntry, TipoAcessoAuditoria } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { PERFIL_LABEL } from '@/services/authService'
import { auditService } from '@/services/auditService'
import { PACIENTES, ATENDIMENTOS } from '@/mock/pacientes'
import { gerarBundleFhir, baixarJson } from '@/utils/fhir'
import { ShieldCheck, ShieldAlert } from 'lucide-vue-next'

const log = ref<AuditLogEntry[]>([])
onMounted(async () => { log.value = [...await auditService.listar()] })

const TIPOS: Record<TipoAcessoAuditoria, { label: string; tone: 'neutral' | 'info' | 'critical' | 'warning' | 'primary' }> = {
  visualizacao: { label: 'Visualização', tone: 'neutral' }, alteracao: { label: 'Alteração', tone: 'info' },
  quebra_vidro: { label: 'Quebra de vidro', tone: 'critical' }, exportacao: { label: 'Exportação', tone: 'warning' },
  negado: { label: 'Acesso negado', tone: 'critical' }, login: { label: 'Login', tone: 'primary' },
}
const tipo = ref<'' | TipoAcessoAuditoria>('')
const pacienteId = ref('')
const filtrado = computed(() => log.value.filter((e) => (!tipo.value || e.tipo === tipo.value) && (!pacienteId.value || e.entidadeId === pacienteId.value)))
const quebras = computed(() => log.value.filter((e) => e.tipo === 'quebra_vidro'))
const revisadas = ref<string[]>([])

// LGPD art. 18: relatório de acessos e portabilidade dos dados do titular.
// No protótipo só gera o arquivo; o fluxo real exigiria protocolo e prazo.
async function relatorioAcessos() {
  const p = PACIENTES.find((x) => x.id === pacienteId.value); if (!p) return
  const acessos = await auditService.acessosDoPaciente(p.id)
  baixarJson(`acessos-${p.numeroProntuario}.json`, { titular: p.nome, geradoEm: '2026-09-25', acessos: acessos.map(({ usuario, perfil, acao, data, hora, tipo }) => ({ usuario, perfil, acao, data, hora, tipo })) })
}
function portabilidade() {
  const p = PACIENTES.find((x) => x.id === pacienteId.value); if (!p) return
  baixarJson(`dados-titular-${p.numeroProntuario}.json`, gerarBundleFhir(p, ATENDIMENTOS.find((a) => a.pacienteId === p.id) ?? null))
}
</script>

<template>
  <div class="aud">
    <header><p class="eyebrow">Rastreabilidade</p><h1>Auditoria e LGPD</h1></header>

    <UiCard v-if="quebras.length" title="Acessos emergenciais para revisão" subtitle="Cada quebra de vidro deve ser revisada pelo comitê de prontuário">
      <ul class="aud-list">
        <li v-for="q in quebras" :key="q.id">
          <span class="aud-icon is-crit"><ShieldAlert :size="16" /></span>
          <div class="aud-info"><strong>{{ q.usuario }}</strong> · {{ q.detalhes }}<p>Justificativa: {{ q.justificativa ?? '—' }}</p></div>
          <UiBadge v-if="revisadas.includes(q.id)" tone="success" size="sm">Revisado</UiBadge>
          <UiButton v-else size="sm" variant="secondary" @click="revisadas.push(q.id)">Marcar revisado</UiButton>
        </li>
      </ul>
    </UiCard>

    <UiCard title="Direitos do titular (LGPD)" subtitle="Relatório de acessos e portabilidade — estrutura demonstrativa, sem efeito legal no protótipo">
      <div class="filtros">
        <select v-model="pacienteId" aria-label="Paciente"><option value="">Selecione o paciente...</option><option v-for="p in PACIENTES" :key="p.id" :value="p.id">{{ p.nome }}</option></select>
        <UiButton size="sm" variant="secondary" :disabled="!pacienteId" @click="relatorioAcessos">Relatório de acessos</UiButton>
        <UiButton size="sm" variant="secondary" :disabled="!pacienteId" @click="portabilidade">Exportar dados (FHIR)</UiButton>
      </div>
    </UiCard>

    <UiCard title="Trilha de auditoria" subtitle="Toda alteração clínica preserva rastreabilidade — nada é sobrescrito sem histórico">
      <template #actions>
        <select v-model="tipo" aria-label="Tipo de acesso"><option value="">Todos os tipos</option><option v-for="(t, k) in TIPOS" :key="k" :value="k">{{ t.label }}</option></select>
      </template>
      <ul class="aud-list">
        <li v-for="e in filtrado" :key="e.id">
          <span class="aud-icon" :class="{ 'is-crit': e.tipo === 'quebra_vidro' || e.tipo === 'negado' }"><ShieldCheck :size="16" /></span>
          <div class="aud-info">
            <div class="aud-info__head">
              <strong>{{ e.acao }}</strong>
              <span class="mono-num">{{ e.data.split('-').reverse().join('/') }} · {{ e.hora }}</span>
            </div>
            <p>{{ e.detalhes }}</p>
            <div class="aud-tags">
              <UiBadge v-if="e.tipo" :tone="TIPOS[e.tipo].tone" size="sm">{{ TIPOS[e.tipo].label }}</UiBadge>
              <UiBadge tone="neutral" size="sm">{{ e.usuario }}</UiBadge>
              <UiBadge tone="info" size="sm">{{ PERFIL_LABEL[e.perfil] }}</UiBadge>
              <UiBadge tone="primary" size="sm">{{ e.entidade }} · {{ e.entidadeId }}</UiBadge>
            </div>
          </div>
        </li>
      </ul>
    </UiCard>
  </div>
</template>

<style scoped>
.aud { display: flex; flex-direction: column; gap: var(--space-5); }
.eyebrow { font-family: var(--font-mono); font-size: 11.5px; text-transform: uppercase; color: var(--color-ink-faint); margin-bottom: 4px; }
h1 { font-size: 24px; }
select { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 6px 8px; font-family: inherit; font-size: 13px; }
.filtros { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.aud-list { display: flex; flex-direction: column; gap: var(--space-3); }
.aud-list li { display: flex; gap: 12px; border-top: 1px solid var(--color-border); padding-top: var(--space-3); align-items: flex-start; }
.aud-list li:first-child { border-top: none; padding-top: 0; }
.aud-icon { width: 32px; height: 32px; border-radius: 9px; background: var(--color-primary-soft); color: var(--color-primary-dark); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.aud-icon.is-crit { background: var(--color-critical-soft); color: var(--color-critical); }
.aud-info { flex: 1; min-width: 0; font-size: 13px; }
.aud-info__head { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.aud-info__head strong { font-size: 13.5px; }
.aud-info__head span { font-size: 11.5px; color: var(--color-ink-soft); }
.aud-info p { font-size: 12.5px; color: var(--color-ink-soft); margin: 4px 0 8px; }
.aud-tags { display: flex; flex-wrap: wrap; gap: 6px; }
</style>
