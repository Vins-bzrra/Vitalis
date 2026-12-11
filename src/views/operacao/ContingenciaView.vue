<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { Wifi, WifiOff, Printer } from 'lucide-vue-next'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { ATENDIMENTOS, PACIENTES } from '@/mock/pacientes'

// Plano de contingência: quando o sistema cai, a assistência continua em papel.
// Aqui ficam os formulários em branco e o "census" impresso dos internados.
const online = ref(navigator.onLine)
const atualiza = () => { online.value = navigator.onLine }
onMounted(() => { window.addEventListener('online', atualiza); window.addEventListener('offline', atualiza) })
onUnmounted(() => { window.removeEventListener('online', atualiza); window.removeEventListener('offline', atualiza) })

const FORMULARIOS = ['Prescrição médica', 'Evolução multiprofissional', 'Controle de sinais vitais', 'Classificação de risco', 'Balanço hídrico', 'Checagem de medicação']
const imprimindo = ref<string | null>(null)
const internados = ATENDIMENTOS.filter((a) => a.internacao?.status === 'ativa').map((a) => ({ a, p: PACIENTES.find((p) => p.id === a.pacienteId)! }))

function imprimir(f: string | null) { imprimindo.value = f; setTimeout(() => window.print(), 50) }
</script>

<template>
  <div class="op">
    <header class="op__head no-print"><h1>Contingência</h1><p>Formulários em branco e censo dos internados para operação em papel durante indisponibilidade.</p></header>
    <UiCard class="no-print">
      <div class="form">
        <UiBadge :tone="online ? 'success' : 'critical'"><component :is="online ? Wifi : WifiOff" :size="13" /> {{ online ? 'Conectado' : 'Sem conexão — registre em papel e digite depois' }}</UiBadge>
        <span class="muted">Última sincronização: 25/09/2026 12:00</span>
      </div>
    </UiCard>
    <div class="op__grid no-print">
      <UiCard title="Formulários em branco">
        <ul class="forms"><li v-for="f in FORMULARIOS" :key="f"><span>{{ f }}</span><UiButton size="sm" variant="ghost" @click="imprimir(f)"><template #icon><Printer :size="14" /></template> Imprimir</UiButton></li></ul>
      </UiCard>
      <UiCard title="Censo de internados">
        <ul class="forms"><li v-for="{ p, a } in internados" :key="a.id"><span>{{ p.leitoAtual }} — {{ p.nome }}</span><span class="muted">{{ p.resumoClinico.alergias.map(x => x.substancia).join(', ') || 'Sem alergias' }}</span></li></ul>
        <UiButton size="sm" variant="secondary" @click="imprimir('censo')"><template #icon><Printer :size="14" /></template> Imprimir censo</UiButton>
      </UiCard>
    </div>

    <section class="print-only">
      <template v-if="imprimindo === 'censo'">
        <h2>Censo de internados — 25/09/2026</h2>
        <table><thead><tr><th>Leito</th><th>Paciente</th><th>Prontuário</th><th>Alergias</th><th>Diagnóstico</th></tr></thead>
          <tbody><tr v-for="{ p, a } in internados" :key="a.id"><td>{{ p.leitoAtual }}</td><td>{{ p.nome }}</td><td>{{ p.numeroProntuario }}</td><td>{{ p.resumoClinico.alergias.map(x => x.substancia).join(', ') }}</td><td>{{ a.internacao?.cidPrincipal }}</td></tr></tbody></table>
      </template>
      <template v-else-if="imprimindo">
        <h2>{{ imprimindo }} — formulário de contingência</h2>
        <p>Paciente: ______________________________ Prontuário: __________ Leito: ______ Data: ___/___/______</p>
        <table><tbody><tr v-for="n in 18" :key="n"><td style="height: 28px">&nbsp;</td><td></td><td></td><td></td></tr></tbody></table>
        <p>Profissional / registro: ______________________________ Assinatura: ______________________</p>
      </template>
    </section>
  </div>
</template>

<style scoped src="./op.css"></style>
<style scoped>
.forms li { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 6px 0; border-bottom: 1px solid var(--color-border); font-size: 13px; }
.print-only { display: none; }
.print-only td, .print-only th { border: 1px solid #999; }
@media print {
  .no-print { display: none !important; }
  .print-only { display: block; }
}
</style>
