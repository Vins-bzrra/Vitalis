<script setup lang="ts">
import { ref } from 'vue'
import { MonitorPlay, Megaphone } from 'lucide-vue-next'
import type { ChamadaPainel } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { operacaoService, nomeParaPainel } from '@/services/operacaoService'
import { PACIENTES } from '@/mock/pacientes'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const chamadas = ref<ChamadaPainel[]>(operacaoService.listarChamadas())
const pacienteId = ref(PACIENTES[0].id)
const destino = ref('Consultório 1')
const prioridade = ref<ChamadaPainel['prioridade']>('normal')
const DESTINOS = ['Classificação de risco', 'Consultório 1', 'Consultório 2', 'Consultório 3', 'Sala de medicação', 'Raio-X', 'Guichê 1', 'Guichê 2']

function chamar(rechamar?: ChamadaPainel) {
  const p = PACIENTES.find((x) => x.id === (rechamar?.pacienteId ?? pacienteId.value))!
  operacaoService.chamar(rechamar
    ? { ...rechamar, chamadoPor: auth.usuario?.nome ?? '—' }
    : { senha: operacaoService.proximaSenha(prioridade.value), pacienteId: p.id, nomeExibicao: nomeParaPainel(p), destino: destino.value, prioridade: prioridade.value, chamadoPor: auth.usuario?.nome ?? '—' })
  chamadas.value = operacaoService.listarChamadas()
}
</script>

<template>
  <div class="op">
    <header class="op__head"><h1>Fila e painel de chamada</h1><p>Senhas por prioridade; o painel de TV exibe apenas nome social/primeiro nome e inicial (LGPD).</p></header>
    <UiCard title="Chamar paciente">
      <template #actions><RouterLink to="/painel-tv" target="_blank"><UiButton size="sm" variant="secondary"><template #icon><MonitorPlay :size="14" /></template> Abrir painel de TV</UiButton></RouterLink></template>
      <div class="form">
        <label>Paciente<select v-model="pacienteId" class="inp"><option v-for="p in PACIENTES" :key="p.id" :value="p.id">{{ p.nome }}</option></select></label>
        <label>Destino<select v-model="destino" class="inp"><option v-for="d in DESTINOS" :key="d">{{ d }}</option></select></label>
        <label>Prioridade<select v-model="prioridade" class="inp"><option value="normal">Normal</option><option value="preferencial">Preferencial (Lei 10.048)</option><option value="emergencia">Emergência</option></select></label>
        <UiButton @click="chamar()"><template #icon><Megaphone :size="14" /></template> Chamar</UiButton>
      </div>
    </UiCard>
    <UiCard title="Últimas chamadas">
      <table>
        <thead><tr><th>Senha</th><th>Exibido no painel</th><th>Destino</th><th>Prioridade</th><th>Por</th><th></th></tr></thead>
        <tbody>
          <tr v-for="c in chamadas" :key="c.id">
            <td class="mono-num"><strong>{{ c.senha }}</strong></td><td>{{ c.nomeExibicao }}</td><td>{{ c.destino }}</td>
            <td><UiBadge :tone="c.prioridade === 'emergencia' ? 'critical' : c.prioridade === 'preferencial' ? 'warning' : 'neutral'" size="sm">{{ c.prioridade }}</UiBadge></td>
            <td class="muted">{{ c.chamadoPor }}</td>
            <td><UiButton size="sm" variant="ghost" @click="chamar(c)">Rechamar</UiButton></td>
          </tr>
        </tbody>
      </table>
    </UiCard>
  </div>
</template>

<style scoped src="./op.css"></style>
