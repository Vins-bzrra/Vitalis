<script setup lang="ts">
import { computed } from 'vue'
import type { Paciente, SinaisVitais } from '@/types'
import { AlertTriangle, ShieldAlert, Pill, Syringe, HeartOff, Baby, Activity, Ear, Languages, Cross } from 'lucide-vue-next'
import { escorePrincipal } from '@/utils/escoresClinicos'
import { calcularIdade } from '@/utils/formatters'

// Os importadores existentes (PacienteShell, TriagemWizard, Acolhimento,
// PatientSummaryCard) continuam funcionando: `vitais` é opcional.
const props = defineProps<{ paciente: Paciente; compact?: boolean; vitais?: SinaisVitais | null }>()

const alergiasGraves = computed(() => props.paciente.resumoClinico.alergias.filter((a) => a.gravidade === 'grave'))
const outrasAlergias = computed(() => props.paciente.resumoClinico.alergias.filter((a) => a.gravidade !== 'grave'))
const temIsolamento = computed(() => !!props.paciente.isolamento)
const onr = computed(() => props.paciente.diretivas?.ordemNaoReanimar)
const escore = computed(() => props.vitais ? escorePrincipal(props.vitais, calcularIdade(props.paciente.dataNascimento)) : null)
const idiomaDiferente = computed(() => props.paciente.idioma && !/^portugu[eê]s$/i.test(props.paciente.idioma.trim()))

const temAlgumAlerta = computed(() =>
  onr.value || !!props.paciente.obito || alergiasGraves.value.length > 0 || outrasAlergias.value.length > 0 || temIsolamento.value ||
  props.paciente.gestante || (escore.value && escore.value.nivel !== 'baixo') || !!props.paciente.pessoaComDeficiencia || idiomaDiferente.value ||
  (!props.compact && props.paciente.resumoClinico.medicamentosEmUso.length > 0)
)
</script>

<template>
  <div v-if="temAlgumAlerta" class="alert-banner" :class="{ 'is-compact': compact }">
    <span v-if="paciente.obito" class="alert-banner__chip is-dark">
      <Cross :size="14" /> Óbito em {{ paciente.obito.data.split('-').reverse().join('/') }} — DO {{ paciente.obito.numeroDO }}
    </span>
    <span v-if="onr" class="alert-banner__chip is-onr" :title="paciente.diretivas?.descricao">
      <HeartOff :size="14" /> ORDEM DE NÃO REANIMAR<template v-if="!compact && paciente.diretivas?.descricao"> — {{ paciente.diretivas.descricao }}</template>
    </span>
    <span v-for="a in alergiasGraves" :key="a.id" class="alert-banner__chip is-critical">
      <ShieldAlert :size="14" /> Alergia grave: {{ a.substancia }}<template v-if="!compact"> ({{ a.reacao }})</template>
    </span>
    <span v-if="escore && escore.nivel !== 'baixo'" class="alert-banner__chip" :class="escore.nivel === 'alto' ? 'is-critical' : 'is-warning'" :title="escore.recomendacao">
      <Activity :size="14" /> {{ escore.nome }} {{ escore.total }} — {{ escore.nivel === 'alto' ? 'deterioração: avaliação imediata' : 'atenção: reavaliar em 1h' }}
    </span>
    <span v-if="temIsolamento" class="alert-banner__chip is-warning">
      <AlertTriangle :size="14" /> Isolamento: {{ paciente.isolamento }}
    </span>
    <span v-if="paciente.gestante" class="alert-banner__chip is-info">
      <Baby :size="14" /> Gestante
    </span>
    <span v-for="a in outrasAlergias" :key="a.id" class="alert-banner__chip is-info">
      <Pill :size="14" /> Alergia: {{ a.substancia }}
    </span>
    <span v-if="paciente.pessoaComDeficiencia" class="alert-banner__chip is-neutral">
      <Ear :size="14" /> {{ paciente.pessoaComDeficiencia }}
    </span>
    <span v-if="idiomaDiferente" class="alert-banner__chip is-neutral">
      <Languages :size="14" /> Idioma: {{ paciente.idioma }}
    </span>
    <span v-if="!compact && paciente.resumoClinico.medicamentosEmUso.length" class="alert-banner__chip is-neutral">
      <Syringe :size="14" /> {{ paciente.resumoClinico.medicamentosEmUso.length }} medicamento(s) em uso contínuo
    </span>
  </div>
</template>

<style scoped>
.alert-banner { display: flex; flex-wrap: wrap; gap: 8px; }
.alert-banner__chip {
  display: inline-flex; align-items: center; gap: 6px;
  padding: 7px 12px; border-radius: 100px; font-size: 12px; font-weight: 600;
}
.is-compact .alert-banner__chip { padding: 5px 10px; font-size: 11.5px; }
.alert-banner__chip.is-critical { background: var(--color-critical-soft); color: var(--color-critical); }
.alert-banner__chip.is-warning { background: var(--color-warning-soft); color: var(--color-warning); }
.alert-banner__chip.is-info { background: var(--color-info-soft); color: var(--color-info); }
.alert-banner__chip.is-neutral { background: #EEF1F4; color: var(--color-ink-soft); }
.alert-banner__chip.is-onr { background: var(--color-critical); color: #fff; letter-spacing: 0.02em; }
.alert-banner__chip.is-dark { background: var(--color-ink); color: #fff; }
</style>
