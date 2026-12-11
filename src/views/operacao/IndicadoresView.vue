<script setup lang="ts">
import { onMounted, ref } from 'vue'
import UiCard from '@/components/ui/UiCard.vue'
import { operacaoService } from '@/services/operacaoService'

type Ind = Awaited<ReturnType<typeof operacaoService.indicadoresAssistenciais>>
const ind = ref<Ind | null>(null)
onMounted(async () => { ind.value = await operacaoService.indicadoresAssistenciais() })
const max = (xs: { v: number }[]) => Math.max(...xs.map((x) => x.v), 1)
</script>

<template>
  <div v-if="ind" class="op">
    <header class="op__head"><h1>Indicadores assistenciais</h1><p>Tempos de porta, ocupação, permanência e segurança do paciente (setembro/2026).</p></header>
    <div class="op__grid">
      <UiCard><div class="kpi"><strong>{{ ind.portaTriagemMin }} min</strong><span>porta → classificação (meta ≤ 10)</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ ind.portaMedicoMin }} min</strong><span>porta → médico</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ ind.taxaOcupacao }}%</strong><span>taxa de ocupação</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ ind.mediaPermanenciaDias }} d</strong><span>média de permanência</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ ind.giroLeito }}</strong><span>giro de leito</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ ind.tempoMedioHigienizacaoMin }} min</strong><span>tempo médio de higienização</span></div></UiCard>
    </div>
    <div class="op__grid">
      <UiCard title="Segurança do paciente">
        <table><tbody>
          <tr><td>Readmissão em 30 dias</td><td class="mono-num">{{ ind.readmissao30d }}%</td></tr>
          <tr><td>Quedas / 1.000 pacientes-dia</td><td class="mono-num">{{ ind.quedasPor1000 }}</td></tr>
          <tr><td>Incidência de LPP</td><td class="mono-num">{{ ind.lppIncidencia }}%</td></tr>
          <tr><td>IPCS associada a CVC / 1.000 CVC-dia</td><td class="mono-num">{{ ind.infeccaoCVCPor1000 }}</td></tr>
          <tr><td>Triagens fora do tempo-alvo (hoje)</td><td class="mono-num">{{ ind.triagensForaDoTempo }}</td></tr>
        </tbody></table>
      </UiCard>
      <UiCard v-for="(serie, k) in { 'Porta → médico (min)': ind.serie.portaMedico, 'Ocupação (%)': ind.serie.ocupacao }" :key="k" :title="k">
        <div class="bars">
          <div v-for="p in serie" :key="p.mes" class="bar"><span class="mono-num">{{ p.v }}</span><div :style="{ height: `${(p.v / max(serie)) * 120}px` }" /><em>{{ p.mes }}</em></div>
        </div>
      </UiCard>
    </div>
  </div>
</template>

<style scoped src="./op.css"></style>
<style scoped>
.bars { display: flex; align-items: flex-end; gap: 10px; height: 170px; }
.bar { flex: 1; display: flex; flex-direction: column; align-items: center; gap: 4px; font-size: 11.5px; }
.bar div { width: 100%; max-width: 36px; background: var(--color-primary); border-radius: 4px 4px 0 0; }
.bar em { font-style: normal; color: var(--color-ink-faint); }
</style>
