<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import type { LoteEstoque, MovimentoControlado } from '@/types'
import UiButton from '@/components/ui/UiButton.vue'
import { operacaoService } from '@/services/operacaoService'
import { verificarPrescricao, SEVERIDADE_META } from '@/utils/apoioDecisao'
import { calcularIdade } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'
import { useInstitucionalStore } from '@/stores/institucional'
import { usePacienteStore } from '@/stores/paciente'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import { STATUS_ADMINISTRACAO_META } from '@/composables/useClinicalMeta'

const institucional = useInstitucionalStore()
const pacienteStore = usePacienteStore()

const auth = useAuthStore()
const estoque = ref<LoteEstoque[]>([])
const movimentos = ref<MovimentoControlado[]>([])
async function recarregar() {
  estoque.value = [...await operacaoService.listarEstoque()]
  movimentos.value = [...await operacaoService.listarMovimentosControlados()]
}
onMounted(() => {
  institucional.carregarAtendimentos()
  pacienteStore.carregarLista()
  recarregar()
})

const HOJE = new Date('2026-09-25T12:00:00')
const diasParaVencer = (l: LoteEstoque) => Math.floor((new Date(l.validade).getTime() - HOJE.getTime()) / 86_400_000)
const situacaoLote = (l: LoteEstoque) => diasParaVencer(l) < 0 ? { label: 'Vencido', tone: 'critical' as const }
  : diasParaVencer(l) <= 60 ? { label: `Vence em ${diasParaVencer(l)} d`, tone: 'warning' as const } : { label: 'Válido', tone: 'success' as const }
// FEFO: primeiro o que vence primeiro.
const estoqueOrdenado = computed(() => [...estoque.value].sort((a, b) => a.medicamento.localeCompare(b.medicamento) || a.validade.localeCompare(b.validade)))

const disp = reactive({ loteId: '', quantidade: 1, pacienteId: '', receita: '' })
const dispErro = ref('')
const dispOk = ref('')
const loteSel = computed(() => estoque.value.find((l) => l.id === disp.loteId))
async function dispensar() {
  dispErro.value = ''; dispOk.value = ''
  try {
    await operacaoService.dispensar(disp.loteId, disp.quantidade, disp.pacienteId, auth.usuario?.nome ?? '—', disp.receita || undefined)
    dispOk.value = 'Dispensação registrada.'
    await recarregar()
  } catch (e) { dispErro.value = (e as Error).message }
}

// SNGPC (Anvisa): escrituração de controlados. Layout simplificado em XML.
function exportarSngpc() {
  const linhas = movimentos.value.map((m) => `  <movimento tipo="${m.tipo}" data="${m.data}" lote="${m.lote}" quantidade="${m.quantidade}"${m.receitaNumero ? ` receita="${m.receitaNumero}"` : ''}>${m.medicamento}</movimento>`).join('\n')
  const url = URL.createObjectURL(new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<sngpc competencia="2026-09">\n${linhas}\n</sngpc>\n`], { type: 'application/xml' }))
  const a = document.createElement('a'); a.href = url; a.download = 'sngpc-2026-09.xml'; a.click(); URL.revokeObjectURL(url)
}

// Validação farmacêutica: roda o mesmo motor de apoio à decisão da prescrição.
const validacoes = computed(() => institucional.atendimentos.flatMap((a) => {
  const p = pacienteStore.pacientes.find((x) => x.id === a.pacienteId)
  if (!p) return []
  const ativa = a.prescricoes.find((pr) => pr.status === 'ativa')
  if (!ativa) return []
  return verificarPrescricao(ativa.itens, { paciente: p, idadeAnos: calcularIdade(p.dataNascimento) })
    .filter((al) => al.severidade !== 'informativo').map((al) => ({ al, paciente: p.nome }))
}))

function nomePaciente(pacienteId: string) {
  return pacienteStore.pacientes.find((p) => p.id === pacienteId)?.nome ?? '—'
}

const dispensacoes = computed(() =>
  institucional.atendimentos.flatMap((a) =>
    a.prescricoes.flatMap((p) => p.itens.map((item) => ({ item, prescricao: p, pacienteId: a.pacienteId })))
  )
)

const administracoesAtrasadas = computed(() =>
  institucional.atendimentos.flatMap((a) => a.administracoes.filter((m) => m.status === 'atrasado' || m.status === 'pendente').map((m) => ({ m, pacienteId: a.pacienteId })))
)
</script>

<template>
  <div class="farm">
    <header><p class="eyebrow">Farmácia</p><h1>Prescrições e dispensação</h1></header>

    <UiCard title="Validação farmacêutica" subtitle="Alertas do apoio à decisão nas prescrições ativas">
      <ul v-if="validacoes.length" class="farm-list">
        <li v-for="v in validacoes" :key="v.paciente + v.al.id"><div><strong>{{ v.paciente }}</strong><span>{{ v.al.mensagem }}</span></div>
          <UiBadge :tone="SEVERIDADE_META[v.al.severidade].tone" size="sm">{{ SEVERIDADE_META[v.al.severidade].label }}</UiBadge></li>
      </ul>
      <UiEmptyState v-else title="Nenhum alerta nas prescrições ativas" />
    </UiCard>

    <UiCard title="Estoque por lote e validade" subtitle="Ordenado por FEFO — lote que vence primeiro sai primeiro">
      <div class="table-scroll">
        <table class="farm-table">
          <thead><tr><th>Medicamento</th><th>Lote</th><th>Validade</th><th>Qtd.</th><th>Controle</th></tr></thead>
          <tbody>
            <tr v-for="l in estoqueOrdenado" :key="l.id">
              <td>{{ l.medicamento }} <UiBadge v-if="l.altaVigilancia" tone="critical" size="sm">MAV</UiBadge></td>
              <td class="mono-num">{{ l.lote }}</td>
              <td><UiBadge :tone="situacaoLote(l).tone" size="sm">{{ l.validade.split('-').reverse().join('/') }} · {{ situacaoLote(l).label }}</UiBadge></td>
              <td class="mono-num">{{ l.quantidade }} {{ l.unidade }}</td>
              <td><UiBadge v-if="l.controlado" tone="warning" size="sm">Portaria 344 · {{ l.controlado }}</UiBadge></td>
            </tr>
          </tbody>
        </table>
      </div>
      <div class="disp">
        <select v-model="disp.loteId" aria-label="Lote"><option value="">Lote...</option><option v-for="l in estoqueOrdenado" :key="l.id" :value="l.id">{{ l.medicamento }} — {{ l.lote }}</option></select>
        <select v-model="disp.pacienteId" aria-label="Paciente"><option value="">Paciente...</option><option v-for="p in pacienteStore.pacientes" :key="p.id" :value="p.id">{{ p.nome }}</option></select>
        <input v-model.number="disp.quantidade" type="number" min="1" aria-label="Quantidade" />
        <input v-if="loteSel?.controlado" v-model="disp.receita" placeholder="Nº da notificação/receita" aria-label="Número da receita" />
        <UiButton size="sm" :disabled="!disp.loteId || !disp.pacienteId" @click="dispensar">Dispensar</UiButton>
        <span v-if="dispErro" class="erro" role="alert">{{ dispErro }}</span><span v-if="dispOk" class="ok">{{ dispOk }}</span>
      </div>
    </UiCard>

    <UiCard title="Livro de controlados" subtitle="Movimentação de substâncias sujeitas a controle especial">
      <template #actions><UiButton size="sm" variant="secondary" @click="exportarSngpc">Exportar SNGPC</UiButton></template>
      <table class="farm-table">
        <thead><tr><th>Data</th><th>Medicamento</th><th>Lote</th><th>Tipo</th><th>Qtd.</th><th>Receita</th><th>Responsável</th></tr></thead>
        <tbody><tr v-for="m in movimentos" :key="m.id"><td>{{ m.data.slice(0, 10).split('-').reverse().join('/') }}</td><td>{{ m.medicamento }}</td><td class="mono-num">{{ m.lote }}</td><td>{{ m.tipo }}</td><td class="mono-num">{{ m.quantidade }}</td><td>{{ m.receitaNumero ?? '—' }}</td><td>{{ m.responsavel }}</td></tr></tbody>
      </table>
    </UiCard>

    <UiCard title="Medicações pendentes de administração" subtitle="Visão consolidada de toda a unidade">
      <ul v-if="administracoesAtrasadas.length" class="farm-list">
        <li v-for="x in administracoesAtrasadas" :key="x.m.id">
          <div><strong>{{ x.m.medicamento }}</strong><span>{{ nomePaciente(x.pacienteId) }} · previsto {{ x.m.horarioPrevisto }}</span></div>
          <UiBadge :tone="STATUS_ADMINISTRACAO_META[x.m.status].tone as any" size="sm">{{ STATUS_ADMINISTRACAO_META[x.m.status].label }}</UiBadge>
        </li>
      </ul>
      <UiEmptyState v-else title="Nenhuma pendência de medicação" />
    </UiCard>

    <UiCard title="Itens prescritos na unidade" subtitle="Todos os medicamentos prescritos nos atendimentos ativos">
      <div class="table-scroll">
        <table class="farm-table">
          <thead><tr><th>Medicamento</th><th>Paciente</th><th>Dose</th><th>Via</th><th>Frequência</th></tr></thead>
          <tbody>
            <tr v-for="d in dispensacoes" :key="d.item.id">
              <td data-label="Medicamento">{{ d.item.medicamento }}</td>
              <td data-label="Paciente">{{ nomePaciente(d.pacienteId) }}</td>
              <td data-label="Dose">{{ d.item.dose }}</td>
              <td data-label="Via">{{ d.item.via }}</td>
              <td data-label="Frequência">{{ d.item.frequencia }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </UiCard>
  </div>
</template>

<style scoped>
.disp { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-top: 12px; }
.disp select, .disp input { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 6px 8px; font-family: inherit; font-size: 13px; }
.disp input[type=number] { width: 70px; }
.erro { color: var(--color-critical); font-size: 12.5px; font-weight: 600; }
.ok { color: var(--color-success); font-size: 12.5px; font-weight: 600; }
.farm { display: flex; flex-direction: column; gap: var(--space-5); }
.eyebrow { font-family: var(--font-mono); font-size: 11.5px; text-transform: uppercase; color: var(--color-ink-faint); margin-bottom: 4px; }
h1 { font-size: 24px; }
.farm-list { display: flex; flex-direction: column; gap: 8px; }
.farm-list li { display: flex; justify-content: space-between; align-items: center; padding: 10px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-md); gap: 10px; }
.farm-list li div { display: flex; flex-direction: column; }
.farm-list li strong { font-size: 13.5px; }
.farm-list li span { font-size: 12px; color: var(--color-ink-soft); }

.table-scroll { overflow-x: auto; }
.farm-table { width: 100%; border-collapse: collapse; font-size: 13px; }
.farm-table th { text-align: left; font-size: 11px; text-transform: uppercase; color: var(--color-ink-faint); padding: 8px 10px; border-bottom: 1px solid var(--color-border); white-space: nowrap; }
.farm-table td { padding: 10px; border-bottom: 1px solid var(--color-border); white-space: nowrap; }

@media (max-width: 700px) {
  .farm-table thead { display: none; }
  .farm-table, .farm-table tbody, .farm-table tr, .farm-table td { display: block; width: 100%; }
  .farm-table tr { border-bottom: 1px solid var(--color-border); padding: var(--space-2) 0; }
  .farm-table td { border-bottom: none; padding: 3px 0; display: flex; justify-content: space-between; }
  .farm-table td::before { content: attr(data-label); font-size: 10.5px; color: var(--color-ink-faint); font-weight: 700; }
}
</style>
