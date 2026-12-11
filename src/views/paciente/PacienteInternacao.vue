<script setup lang="ts">
import type { Atendimento, Paciente } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import { formatarDataHora } from '@/utils/formatters'

import { computed, reactive, ref } from 'vue'
import type { TipoAlta } from '@/types'
import UiButton from '@/components/ui/UiButton.vue'
import { resumoAlta } from '@/utils/resumoAutomatico'
import { assinarSimulado } from '@/utils/apoioDecisao'
import { operacaoService } from '@/services/operacaoService'
import { auditService } from '@/services/auditService'
import { useAuthStore } from '@/stores/auth'
import { usePermissions } from '@/composables/usePermissions'

const props = defineProps<{ paciente: Paciente; atendimento: Atendimento | null }>()
const auth = useAuthStore()
const { can } = usePermissions()
const podeAlta = computed(() => can('prescricao.criar') || can('evolucao_medica.criar'))

const TIPOS_ALTA: Record<TipoAlta, string> = { melhorada: 'Alta melhorada', curada: 'Alta curada', a_pedido: 'A pedido', evasao: 'Evasão', transferencia: 'Transferência externa', obito: 'Óbito' }
const formAberto = ref(false)
const msg = ref('')
const alta = reactive({ tipoAlta: 'melhorada' as TipoAlta, diagnosticoFinal: '', resumo: '', orientacoes: '', retorno: '' })
const reconciliacao = ref<{ medicamento: string; conduta: 'manter' | 'suspender' | 'alterar' | 'novo'; observacao?: string }[]>([])
const obito = reactive({ causaBasica: '', cid: '', numeroDO: '' })

function abrirAlta() {
  if (!props.atendimento) return
  const r = resumoAlta(props.paciente, props.atendimento)
  alta.resumo = r.resumo
  alta.diagnosticoFinal = props.atendimento.internacao?.cidPrincipal ?? ''
  reconciliacao.value = r.medicamentos.map((m) => ({ medicamento: m, conduta: 'manter' as const }))
  formAberto.value = true
}

async function confirmarAlta() {
  const a = props.atendimento
  if (!a || !alta.diagnosticoFinal.trim()) return
  const quem = auth.usuario?.nome ?? '—'
  const r = resumoAlta(props.paciente, a)
  a.alta = {
    id: `alta-${Date.now().toString(36)}`, data: '2026-09-25', hora: '12:00', diagnosticoFinal: alta.diagnosticoFinal,
    resumoInternacao: alta.resumo, procedimentosRealizados: r.procedimentos, examesRelevantes: r.exames,
    medicamentosPrescritos: reconciliacao.value.filter((x) => x.conduta !== 'suspender').map((x) => x.medicamento),
    orientacoes: alta.orientacoes, retorno: alta.retorno, encaminhamentos: [], medicoResponsavel: quem,
    tipoAlta: alta.tipoAlta, reconciliacao: reconciliacao.value, assinatura: assinarSimulado(alta.resumo, quem, auth.usuario?.registro),
  }
  if (alta.tipoAlta === 'obito') {
    props.paciente.obito = { data: '2026-09-25', hora: '12:00', causaBasica: obito.causaBasica, cid: obito.cid, numeroDO: obito.numeroDO, medicoAtestante: quem }
    a.status = 'obito'; props.paciente.statusAtual = 'obito'
  } else { a.status = 'alta_realizada'; props.paciente.statusAtual = 'alta_realizada' }
  if (a.internacao) {
    a.internacao.status = 'finalizada'
    const ordem = await operacaoService.liberarLeito(a.internacao.leitoId)
    msg.value = `Alta registrada. Leito liberado e ordem de higienização terminal ${ordem.id} aberta.`
  } else msg.value = 'Alta registrada.'
  if (auth.usuario) await auditService.registrar({ usuario: quem, perfil: auth.usuario.perfil, acao: `Registrou alta (${TIPOS_ALTA[alta.tipoAlta]})`, entidade: 'Paciente', entidadeId: props.paciente.id, detalhes: alta.diagnosticoFinal })
  formAberto.value = false
}
</script>

<template>
  <div class="internacao">
    <UiCard v-if="atendimento?.internacao" title="Internação atual">
      <dl class="dl">
        <div><dt>Motivo</dt><dd>{{ atendimento.internacao.motivo }}</dd></div>
        <div><dt>Médico responsável</dt><dd>{{ atendimento.internacao.medicoResponsavel }}</dd></div>
        <div><dt>Data de entrada</dt><dd>{{ formatarDataHora(atendimento.internacao.dataEntrada) }}</dd></div>
        <div><dt>Setor / Leito atual</dt><dd>{{ paciente.setorAtual }} · {{ paciente.leitoAtual }}</dd></div>
        <div><dt>Status</dt><dd><UiBadge :tone="atendimento.internacao.status === 'ativa' ? 'teal' : 'neutral'" size="sm">{{ atendimento.internacao.status }}</UiBadge></dd></div>
        <div><dt>Nº AIH</dt><dd class="mono-num">{{ atendimento.internacao.numeroAih ?? '—' }}</dd></div>
        <div><dt>Caráter</dt><dd>{{ atendimento.internacao.carater ?? '—' }}</dd></div>
        <div><dt>CID principal</dt><dd>{{ atendimento.internacao.cidPrincipal ?? '—' }}</dd></div>
        <div><dt>CIDs secundários</dt><dd>{{ atendimento.internacao.cidSecundarios?.join(', ') || '—' }}</dd></div>
        <div><dt>Previsão de alta</dt><dd><input v-model="atendimento.internacao.previsaoAlta" type="date" class="inp" aria-label="Previsão de alta" /></dd></div>
        <div><dt>Nº regulação</dt><dd>{{ atendimento.internacao.numeroRegulacao ?? '—' }}</dd></div>
      </dl>
      <div v-if="podeAlta && atendimento.internacao.status === 'ativa' && !formAberto" class="acoes"><UiButton @click="abrirAlta">Registrar alta</UiButton></div>
    </UiCard>
    <p v-if="msg" class="msg" role="status">{{ msg }}</p>

    <UiCard v-if="formAberto && atendimento" title="Alta hospitalar" subtitle="Resumo pré-preenchido automaticamente a partir do prontuário — revise antes de assinar">
      <div class="alta-form">
        <label>Tipo de alta<select v-model="alta.tipoAlta" class="inp"><option v-for="(l, k) in TIPOS_ALTA" :key="k" :value="k">{{ l }}</option></select></label>
        <label>Diagnóstico final (CID)<input v-model="alta.diagnosticoFinal" class="inp" /></label>
        <label class="full">Resumo da internação<textarea v-model="alta.resumo" rows="6" class="inp" /></label>
        <div class="full">
          <strong>Reconciliação medicamentosa</strong>
          <ul class="rec"><li v-for="r in reconciliacao" :key="r.medicamento"><span>{{ r.medicamento }}</span>
            <select v-model="r.conduta" class="inp" :aria-label="`Conduta para ${r.medicamento}`"><option value="manter">Manter</option><option value="suspender">Suspender</option><option value="alterar">Alterar</option></select></li></ul>
        </div>
        <label class="full">Orientações<textarea v-model="alta.orientacoes" rows="2" class="inp" /></label>
        <label>Retorno<input v-model="alta.retorno" class="inp" placeholder="Ex.: UBS em 7 dias" /></label>
        <template v-if="alta.tipoAlta === 'obito'">
          <label>Causa básica<input v-model="obito.causaBasica" class="inp" /></label>
          <label>CID do óbito<input v-model="obito.cid" class="inp" /></label>
          <label>Nº Declaração de Óbito<input v-model="obito.numeroDO" class="inp" /></label>
        </template>
        <div class="full acoes">
          <UiButton variant="ghost" @click="formAberto = false">Cancelar</UiButton>
          <UiButton :disabled="!alta.diagnosticoFinal.trim() || (alta.tipoAlta === 'obito' && !obito.numeroDO)" @click="confirmarAlta">Assinar e registrar alta</UiButton>
        </div>
      </div>
    </UiCard>
    <UiEmptyState v-else title="Paciente não está internado" description="Não há internação ativa associada a este atendimento." />

    <UiCard title="Histórico de transferências">
      <ul v-if="atendimento?.transferencias.length" class="transf-list">
        <li v-for="t in atendimento.transferencias" :key="t.id">
          <div class="transf-list__route">
            <span>{{ t.origemSetor }}<template v-if="t.origemLeito"> ({{ t.origemLeito }})</template></span>
            <span class="transf-list__arrow">→</span>
            <span>{{ t.destinoSetor }}<template v-if="t.destinoLeito"> ({{ t.destinoLeito }})</template></span>
          </div>
          <p class="transf-list__motivo">{{ t.motivo }}</p>
          <p class="transf-list__meta">{{ t.responsavel }} · {{ t.data.split('-').reverse().join('/') }} às {{ t.hora }}</p>
        </li>
      </ul>
      <UiEmptyState v-else title="Nenhuma transferência registrada" />
    </UiCard>

    <UiCard v-if="atendimento?.alta" title="Documento de alta">
      <dl class="dl">
        <div><dt>Diagnóstico final</dt><dd>{{ atendimento.alta.diagnosticoFinal }}</dd></div>
        <div><dt>Resumo</dt><dd>{{ atendimento.alta.resumoInternacao }}</dd></div>
        <div><dt>Orientações</dt><dd>{{ atendimento.alta.orientacoes }}</dd></div>
        <div><dt>Retorno</dt><dd>{{ atendimento.alta.retorno }}</dd></div>
        <div><dt>Médico responsável</dt><dd>{{ atendimento.alta.medicoResponsavel }}</dd></div>
      </dl>
    </UiCard>
  </div>
</template>

<style scoped>
.inp { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 6px 8px; font-family: inherit; font-size: 13px; width: 100%; }
.acoes { display: flex; justify-content: flex-end; gap: 8px; margin-top: var(--space-3); }
.msg { color: var(--color-success); font-weight: 600; font-size: 13px; }
.alta-form { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
.alta-form label { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--color-ink-soft); }
.alta-form .full { grid-column: 1 / -1; }
.rec li { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 4px 0; font-size: 13px; }
.rec select { width: 140px; }
.internacao { display: flex; flex-direction: column; gap: var(--space-4); }
.dl { display: flex; flex-direction: column; gap: var(--space-3); }
.dl dt { font-size: 11px; text-transform: uppercase; letter-spacing: 0.04em; color: var(--color-ink-faint); font-weight: 700; margin-bottom: 4px; }
.dl dd { font-size: 13.5px; line-height: 1.6; }

.transf-list { display: flex; flex-direction: column; gap: var(--space-3); }
.transf-list li { border-top: 1px solid var(--color-border); padding-top: var(--space-3); }
.transf-list li:first-child { border-top: none; padding-top: 0; }
.transf-list__route { display: flex; align-items: center; gap: 8px; font-weight: 600; font-size: 13.5px; }
.transf-list__arrow { color: var(--color-critical); }
.transf-list__motivo { font-size: 12.5px; color: var(--color-ink-soft); margin-top: 4px; }
.transf-list__meta { font-size: 11.5px; color: var(--color-ink-faint); margin-top: 2px; }
</style>
