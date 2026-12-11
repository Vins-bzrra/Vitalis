<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import type { Agendamento, StatusAgendamento } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { operacaoService } from '@/services/operacaoService'
import { HOJE, PROFISSIONAIS_AGENDA } from '@/mock/operacao'
import { PACIENTES } from '@/mock/pacientes'

const agenda = ref<Agendamento[]>([])
const data = ref(HOJE)
const profissional = ref('')
const erro = ref('')
onMounted(async () => { agenda.value = await operacaoService.listarAgenda() })

const STATUS: Record<StatusAgendamento, { label: string; tone: 'primary' | 'success' | 'warning' | 'critical' | 'info' | 'teal' | 'neutral' }> = {
  agendado: { label: 'Agendado', tone: 'neutral' }, confirmado: { label: 'Confirmado', tone: 'info' }, chegou: { label: 'Chegou', tone: 'teal' },
  em_atendimento: { label: 'Em atendimento', tone: 'primary' }, atendido: { label: 'Atendido', tone: 'success' },
  faltou: { label: 'Faltou', tone: 'critical' }, cancelado: { label: 'Cancelado', tone: 'neutral' },
}
const PROXIMO: Partial<Record<StatusAgendamento, StatusAgendamento>> = { agendado: 'confirmado', confirmado: 'chegou', chegou: 'em_atendimento', em_atendimento: 'atendido' }
const nome = (id: string) => PACIENTES.find((p) => p.id === id)?.nome ?? id

const doDia = computed(() => agenda.value
  .filter((a) => a.data === data.value && (!profissional.value || a.profissional === profissional.value))
  .sort((a, b) => a.hora.localeCompare(b.hora)))
const absenteismo = computed(() => {
  const fim = agenda.value.filter((a) => ['atendido', 'faltou'].includes(a.status))
  return fim.length ? Math.round((fim.filter((a) => a.status === 'faltou').length / fim.length) * 100) : 0
})

const novo = reactive({ pacienteId: PACIENTES[0].id, profissional: PROFISSIONAIS_AGENDA[0].nome, hora: '14:00', tipo: 'retorno' as Agendamento['tipo'] })
async function agendar() {
  erro.value = ''
  try {
    const esp = PROFISSIONAIS_AGENDA.find((p) => p.nome === novo.profissional)!.especialidade
    await operacaoService.agendar({ ...novo, especialidade: esp, data: data.value, duracaoMin: 20 })
  } catch (e) { erro.value = (e as Error).message }
}
async function avancar(a: Agendamento, s: StatusAgendamento) { await operacaoService.alterarStatusAgendamento(a.id, s) }
</script>

<template>
  <div class="op">
    <header class="op__head"><h1>Agenda ambulatorial</h1><p>Marcação por profissional, confirmação, chegada e absenteísmo.</p></header>
    <div class="op__grid">
      <UiCard><div class="kpi"><strong>{{ doDia.length }}</strong><span>consultas no dia</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ doDia.filter(a => a.status === 'chegou').length }}</strong><span>aguardando na recepção</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ absenteismo }}%</strong><span>absenteísmo (finalizados)</span></div></UiCard>
    </div>
    <UiCard title="Novo agendamento">
      <div class="form">
        <label>Data<input v-model="data" type="date" class="inp" /></label>
        <label>Paciente<select v-model="novo.pacienteId" class="inp"><option v-for="p in PACIENTES" :key="p.id" :value="p.id">{{ p.nome }}</option></select></label>
        <label>Profissional<select v-model="novo.profissional" class="inp"><option v-for="p in PROFISSIONAIS_AGENDA" :key="p.nome">{{ p.nome }}</option></select></label>
        <label>Hora<input v-model="novo.hora" type="time" step="1200" class="inp" /></label>
        <label>Tipo<select v-model="novo.tipo" class="inp"><option value="primeira_vez">Primeira vez</option><option value="retorno">Retorno</option><option value="procedimento">Procedimento</option><option value="teleconsulta">Teleconsulta</option></select></label>
        <UiButton @click="agendar">Agendar</UiButton>
      </div>
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
    </UiCard>
    <UiCard :title="`Agenda de ${data.split('-').reverse().join('/')}`">
      <template #actions>
        <select v-model="profissional" class="inp" aria-label="Filtrar profissional"><option value="">Todos os profissionais</option><option v-for="p in PROFISSIONAIS_AGENDA" :key="p.nome">{{ p.nome }}</option></select>
      </template>
      <table v-if="doDia.length">
        <thead><tr><th>Hora</th><th>Paciente</th><th>Profissional</th><th>Tipo</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr v-for="a in doDia" :key="a.id">
            <td class="mono-num">{{ a.hora }}</td><td>{{ nome(a.pacienteId) }}</td>
            <td>{{ a.profissional }}<div class="muted">{{ a.especialidade }}</div></td><td>{{ a.tipo.replace('_', ' ') }}</td>
            <td><UiBadge :tone="STATUS[a.status].tone" size="sm">{{ STATUS[a.status].label }}</UiBadge></td>
            <td>
              <UiButton v-if="PROXIMO[a.status]" size="sm" variant="secondary" @click="avancar(a, PROXIMO[a.status]!)">{{ STATUS[PROXIMO[a.status]!].label }}</UiButton>
              <UiButton v-if="a.status === 'agendado' || a.status === 'confirmado'" size="sm" variant="ghost" @click="avancar(a, 'faltou')">Faltou</UiButton>
            </td>
          </tr>
        </tbody>
      </table>
      <p v-else class="muted">Nenhum agendamento.</p>
    </UiCard>
  </div>
</template>

<style scoped src="./op.css"></style>
