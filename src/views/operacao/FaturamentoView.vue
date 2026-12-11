<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Download } from 'lucide-vue-next'
import type { ContaFaturamento } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { operacaoService } from '@/services/operacaoService'
import { PACIENTES } from '@/mock/pacientes'

const contas = ref<ContaFaturamento[]>([])
const modalidade = ref<'' | ContaFaturamento['modalidade']>('')
onMounted(async () => { contas.value = await operacaoService.listarContas() })
const nome = (id: string) => PACIENTES.find((p) => p.id === id)?.nome ?? id
const total = (c: ContaFaturamento) => c.itens.reduce((s, i) => s + i.quantidade * i.valorUnitario, 0)
const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
const filtradas = computed(() => contas.value.filter((c) => !modalidade.value || c.modalidade === modalidade.value))
const TONE: Record<ContaFaturamento['status'], 'neutral' | 'warning' | 'info' | 'success' | 'critical'> = { aberta: 'neutral', em_auditoria: 'warning', fechada: 'info', enviada: 'success', glosada: 'critical' }
const PROX: Partial<Record<ContaFaturamento['status'], ContaFaturamento['status']>> = { aberta: 'em_auditoria', em_auditoria: 'fechada', fechada: 'enviada', glosada: 'em_auditoria' }

function baixar(nomeArq: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }))
  const a = document.createElement('a'); a.href = url; a.download = nomeArq; a.click(); URL.revokeObjectURL(url)
}
// Exportações em layout simplificado — os leiautes oficiais (TISS 4.x, BPA-I, SISAIH01) seriam gerados no backend.
function exportar(c: ContaFaturamento) {
  if (c.modalidade === 'TISS') {
    const itens = c.itens.map((i) => `    <ans:procedimento><ans:codigoTabela>22</ans:codigoTabela><ans:codigo>${i.codigo}</ans:codigo><ans:descricao>${i.descricao}</ans:descricao><ans:quantidade>${i.quantidade}</ans:quantidade><ans:valorUnitario>${i.valorUnitario.toFixed(2)}</ans:valorUnitario></ans:procedimento>`).join('\n')
    baixar(`tiss-${c.id}.xml`, `<?xml version="1.0" encoding="UTF-8"?>\n<ans:mensagemTISS xmlns:ans="http://www.ans.gov.br/padroes/tiss/schemas">\n  <ans:guia competencia="${c.competencia}">\n${itens}\n  </ans:guia>\n</ans:mensagemTISS>\n`, 'application/xml')
  } else {
    const linhas = c.itens.map((i) => [c.modalidade, c.competencia.replace('-', ''), i.codigo.replace(/\D/g, ''), String(i.quantidade).padStart(6, '0'), nome(c.pacienteId).toUpperCase().padEnd(30).slice(0, 30)].join(';'))
    baixar(`${c.modalidade.toLowerCase()}-${c.id}.txt`, linhas.join('\r\n'), 'text/plain')
  }
}
async function avancar(c: ContaFaturamento) { const s = PROX[c.status]; if (s) await operacaoService.alterarStatusConta(c.id, s) }
</script>

<template>
  <div class="op">
    <header class="op__head"><h1>Faturamento</h1><p>Contas SUS (AIH, BPA) e saúde suplementar (TISS), com auditoria de glosas.</p></header>
    <div class="op__grid">
      <UiCard><div class="kpi"><strong>{{ brl(contas.reduce((s, c) => s + total(c), 0)) }}</strong><span>total em contas</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ contas.filter(c => c.status === 'glosada').length }}</strong><span>contas glosadas</span></div></UiCard>
      <UiCard><div class="kpi"><strong>{{ contas.filter(c => c.status === 'aberta' || c.status === 'em_auditoria').length }}</strong><span>pendentes de fechamento</span></div></UiCard>
    </div>
    <UiCard title="Contas">
      <template #actions><select v-model="modalidade" class="inp" aria-label="Modalidade"><option value="">Todas</option><option>AIH</option><option>BPA</option><option>TISS</option></select></template>
      <table>
        <thead><tr><th>Conta</th><th>Paciente</th><th>Modalidade</th><th>Competência</th><th>Valor</th><th>Status</th><th></th></tr></thead>
        <tbody>
          <tr v-for="c in filtradas" :key="c.id">
            <td class="mono-num">{{ c.id }}</td><td>{{ nome(c.pacienteId) }}<div v-if="c.glosas?.length" class="erro">Glosa: {{ c.glosas.join('; ') }}</div></td>
            <td>{{ c.modalidade }}</td><td>{{ c.competencia }}</td><td class="mono-num">{{ brl(total(c)) }}</td>
            <td><UiBadge :tone="TONE[c.status]" size="sm">{{ c.status.replace('_', ' ') }}</UiBadge></td>
            <td style="white-space: nowrap">
              <UiButton v-if="PROX[c.status]" size="sm" variant="secondary" @click="avancar(c)">{{ c.status === 'glosada' ? 'Recursar' : 'Avançar' }}</UiButton>
              <UiButton size="sm" variant="ghost" :aria-label="`Exportar ${c.modalidade}`" @click="exportar(c)"><template #icon><Download :size="14" /></template> {{ c.modalidade }}</UiButton>
            </td>
          </tr>
        </tbody>
      </table>
    </UiCard>
  </div>
</template>

<style scoped src="./op.css"></style>
