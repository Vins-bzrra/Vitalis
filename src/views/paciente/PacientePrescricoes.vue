<script setup lang="ts">
import { computed, ref } from 'vue'
import { Plus, RefreshCcw, ShieldCheck, Clock } from 'lucide-vue-next'
import type { Atendimento, Paciente, Prescricao } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import PrescricaoForm from '@/components/clinical/PrescricaoForm.vue'
import { usePermissions } from '@/composables/usePermissions'
import { formatarDataHora } from '@/utils/formatters'

const props = defineProps<{ paciente: Paciente; atendimento: Atendimento | null }>()
const { can } = usePermissions()

const modo = ref<'lista' | 'nova'>('lista')
const base = ref<Prescricao | null>(null)

const AGORA = new Date('2026-09-25T12:00:00').getTime()
function vencida(p: Prescricao) {
  return p.status === 'ativa' && !!p.validaAte && new Date(p.validaAte).getTime() < AGORA
}

const CATEGORIA_LABEL: Record<string, string> = {
  medicamento: 'Medicamento', dieta: 'Dieta', cuidado: 'Cuidado', oxigenio: 'O₂', hemoderivado: 'Hemoderivado', procedimento: 'Procedimento',
}

const ordenadas = computed(() => props.atendimento?.prescricoes ?? [])

function nova() { base.value = null; modo.value = 'nova' }
function renovar(p: Prescricao) { base.value = p; modo.value = 'nova' }
</script>

<template>
  <div class="prescricoes">
    <UiCard v-if="modo === 'nova' && atendimento" :title="base ? 'Renovar prescrição (24h)' : 'Nova prescrição'" subtitle="Alergias, interações, dose, duplicidade e alta vigilância são verificadas automaticamente">
      <PrescricaoForm :paciente="paciente" :atendimento="atendimento" :base="base" @salvo="modo = 'lista'" @cancelar="modo = 'lista'" />
    </UiCard>

    <div v-else-if="atendimento && can('prescricao.criar')" class="prescricoes__toolbar">
      <UiButton size="sm" @click="nova"><template #icon><Plus :size="14" /></template> Nova prescrição</UiButton>
    </div>

    <template v-if="ordenadas.length">
      <UiCard v-for="p in ordenadas" :key="p.id" :subtitle="`${p.profissional} · ${p.data.split('-').reverse().join('/')} às ${p.hora}`">
        <template #actions>
          <UiBadge v-if="vencida(p)" tone="critical" size="sm"><Clock :size="11" /> Vencida — renovar</UiBadge>
          <UiBadge v-else :tone="p.status === 'ativa' ? 'success' : p.status === 'suspensa' ? 'critical' : 'neutral'" size="sm">{{ p.status }}</UiBadge>
          <UiButton v-if="p.status === 'ativa' && can('prescricao.criar') && modo === 'lista'" size="sm" variant="secondary" @click="renovar(p)">
            <template #icon><RefreshCcw :size="13" /></template> Renovar
          </UiButton>
        </template>

        <p v-if="p.validaAte" class="presc-meta">Válida até {{ formatarDataHora(p.validaAte) }}</p>
        <p v-if="p.assinatura" class="presc-meta presc-meta--sig">
          <ShieldCheck :size="13" /> Assinada (simulação) por {{ p.assinatura.por }}<template v-if="p.assinatura.registro"> · {{ p.assinatura.registro }}</template> · {{ p.assinatura.hash }}
        </p>

        <div class="table-scroll">
          <table class="presc-table">
            <thead>
              <tr><th>Item</th><th>Dose</th><th>Via</th><th>Frequência</th><th>Horários</th><th>Duração</th></tr>
            </thead>
            <tbody>
              <tr v-for="item in p.itens" :key="item.id">
                <td data-label="Item">
                  <span v-if="item.categoria && item.categoria !== 'medicamento'" class="cat">{{ CATEGORIA_LABEL[item.categoria] }}</span>
                  <strong>{{ item.medicamento }}</strong>
                  <span v-if="item.altaVigilancia" class="flag is-mav">MAV</span>
                  <span v-if="item.antimicrobiano" class="flag is-atb">ATB</span>
                  <span v-if="item.urgencia && item.urgencia !== 'rotina'" class="flag is-urg">{{ item.urgencia }}</span>
                  <span v-if="item.diluicao" class="sub">Diluir em {{ item.diluicao }}<template v-if="item.tempoInfusao"> · correr em {{ item.tempoInfusao }}</template></span>
                  <span v-if="item.seNecessario" class="sub">S/N: {{ item.criterioSeNecessario || 'conforme necessidade' }}<template v-if="item.doseMaximaDiaria"> · máx. {{ item.doseMaximaDiaria }}/dia</template></span>
                  <span v-if="item.justificativaAntimicrobiano" class="sub">CCIH: {{ item.justificativaAntimicrobiano }}</span>
                  <span v-if="item.duplaChecagem" class="sub is-ok">Dupla checagem: {{ item.duplaChecagem.por }}</span>
                  <span v-if="item.observacoes" class="obs">{{ item.observacoes }}</span>
                </td>
                <td data-label="Dose">{{ item.dose }}</td>
                <td data-label="Via">{{ item.via }}</td>
                <td data-label="Frequência">{{ item.frequencia }}</td>
                <td data-label="Horários" class="mono-num">{{ item.horarios.join(', ') }}</td>
                <td data-label="Duração">{{ item.duracao }}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div v-if="p.alertasIgnorados?.length" class="ignored">
          <p class="ignored__title">Alertas mantidos com justificativa</p>
          <p v-for="(a, i) in p.alertasIgnorados" :key="i">• {{ a.alerta }} — <em>{{ a.justificativa }}</em></p>
        </div>
      </UiCard>
    </template>
    <UiEmptyState v-else-if="modo === 'lista'" title="Nenhuma prescrição registrada" description="Este atendimento ainda não possui prescrições médicas." />
  </div>
</template>

<style scoped>
.prescricoes { display: flex; flex-direction: column; gap: var(--space-4); }
.prescricoes__toolbar { display: flex; justify-content: flex-end; }
.presc-meta { font-size: 11.5px; color: var(--color-ink-soft); margin-bottom: 4px; display: flex; align-items: center; gap: 5px; }
.presc-meta--sig { color: var(--color-success); font-weight: 600; margin-bottom: var(--space-3); }
.table-scroll { overflow-x: auto; }
.presc-table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.presc-table th { text-align: left; color: var(--color-ink-faint); text-transform: uppercase; font-size: 10.5px; padding: 6px 10px; border-bottom: 1px solid var(--color-border); white-space: nowrap; }
.presc-table td { padding: 10px; border-bottom: 1px solid var(--color-border); vertical-align: top; }
.cat { display: block; font-size: 10px; text-transform: uppercase; color: var(--color-teal); font-weight: 700; }
.sub { display: block; font-size: 11px; color: var(--color-ink-soft); margin-top: 2px; }
.sub.is-ok { color: var(--color-success); }
.flag { font-size: 9.5px; font-weight: 800; padding: 1px 5px; border-radius: 4px; margin-left: 4px; vertical-align: middle; text-transform: uppercase; }
.flag.is-mav { background: var(--color-critical); color: #fff; }
.flag.is-atb { background: var(--color-warning-soft); color: var(--color-warning); }
.flag.is-urg { background: var(--color-info-soft); color: var(--color-info); }
.obs { display: block; color: var(--color-critical); font-size: 11px; font-weight: 600; margin-top: 2px; }
.ignored { margin-top: var(--space-3); padding: 8px 10px; background: var(--color-warning-soft); border-radius: var(--radius-sm); font-size: 11.5px; }
.ignored__title { font-weight: 700; color: var(--color-warning); margin-bottom: 2px; }

@media (max-width: 700px) {
  .presc-table thead { display: none; }
  .presc-table, .presc-table tbody, .presc-table tr, .presc-table td { display: block; width: 100%; }
  .presc-table tr { border: 1px solid var(--color-border); border-radius: var(--radius-md); margin-bottom: 10px; padding: 8px; }
  .presc-table td { border-bottom: none; padding: 5px 4px; }
  .presc-table td::before { content: attr(data-label); display: block; font-size: 10.5px; color: var(--color-ink-faint); font-weight: 700; text-transform: uppercase; }
}
</style>
