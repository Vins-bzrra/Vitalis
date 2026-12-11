<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import type { Atendimento, Exame, Paciente } from '@/types'
import UiButton from '@/components/ui/UiButton.vue'
import { useAuthStore } from '@/stores/auth'
import { auditService } from '@/services/auditService'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import { STATUS_EXAME_META } from '@/composables/useClinicalMeta'
import { FlaskConical, Image as ImageIcon } from 'lucide-vue-next'

const props = defineProps<{ paciente: Paciente; atendimento: Atendimento | null }>()
const auth = useAuthStore()
const AGORA = '2026-09-25T12:00:00'

// Catálogo simplificado com código SIGTAP para faturamento.
const CATALOGO = [
  { nome: 'Hemograma completo', tipo: 'laboratorial', material: 'Sangue (EDTA)', jejum: 'Não necessário', sigtap: '02.02.02.038-0' },
  { nome: 'Creatinina', tipo: 'laboratorial', material: 'Soro', jejum: 'Não necessário', sigtap: '02.02.01.031-7' },
  { nome: 'Glicemia de jejum', tipo: 'laboratorial', material: 'Plasma (fluoreto)', jejum: '8 horas', sigtap: '02.02.01.047-3' },
  { nome: 'Lactato', tipo: 'laboratorial', material: 'Sangue arterial', jejum: 'Não necessário', sigtap: '02.02.01.056-2' },
  { nome: 'Hemocultura', tipo: 'laboratorial', material: 'Sangue (frasco aeróbio)', jejum: 'Não necessário', sigtap: '02.02.08.015-3' },
  { nome: 'Radiografia de tórax PA', tipo: 'imagem', material: '—', jejum: 'Não necessário', sigtap: '02.04.03.015-3' },
  { nome: 'Tomografia de crânio', tipo: 'imagem', material: '—', jejum: '4 horas (se contraste)', sigtap: '02.06.01.007-9' },
] as const
const nova = reactive({ nome: CATALOGO[0].nome as string, justificativa: '', cid: '', prioridade: 'rotina' as 'rotina' | 'urgente' })
const itemCat = computed(() => CATALOGO.find((c) => c.nome === nova.nome)!)
const formAberto = ref(false)

async function solicitar() {
  if (!props.atendimento || !nova.justificativa.trim()) return
  const c = itemCat.value
  props.atendimento.exames.unshift({
    id: `ex-${Date.now().toString(36)}`, nome: c.nome, tipo: c.tipo, solicitadoEm: AGORA, solicitadoPor: auth.usuario?.nome ?? '—',
    status: 'solicitado', material: c.material, jejum: c.jejum, justificativa: nova.justificativa, cid: nova.cid, prioridade: nova.prioridade, codigoSigtap: c.sigtap,
  })
  if (auth.usuario) await auditService.registrar({ usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: `Solicitou exame ${c.nome}`, entidade: 'Paciente', entidadeId: props.paciente.id, detalhes: nova.justificativa })
  nova.justificativa = ''; formAberto.value = false
}

function registrarColeta(e: Exame) {
  e.coleta = { por: auth.usuario?.nome ?? '—', em: AGORA, tubo: e.material ?? '—' }
  e.status = 'aguardando_realizacao'
}

const comunicadoA = ref('')
function darCiencia(e: Exame) {
  e.cienciaCritico = { comunicadoA: comunicadoA.value || 'Médico assistente', por: auth.usuario?.nome ?? '—', em: AGORA }
  if (auth.usuario) auditService.registrar({ usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: 'Registrou ciência de resultado crítico', entidade: 'Paciente', entidadeId: props.paciente.id, detalhes: e.nome })
}

const pacsAberto = ref<Exame | null>(null)
const brilho = ref(100)

const pendentes = computed(() => props.atendimento?.exames.filter(e => e.status === 'solicitado' || e.status === 'aguardando_realizacao') ?? [])
const disponiveis = computed(() => props.atendimento?.exames.filter(e => e.status === 'resultado_disponivel' || e.status === 'resultado_critico') ?? [])
const comHistorico = computed(() => props.atendimento?.exames.filter(e => (e.historicoParametro?.length ?? 0) > 1) ?? [])
</script>

<template>
  <div class="exames">
    <UiCard title="Solicitar exame" subtitle="Material, preparo e código SIGTAP preenchidos pelo catálogo">
      <template #actions><UiButton v-if="!formAberto && atendimento" size="sm" @click="formAberto = true">Nova solicitação</UiButton></template>
      <div v-if="formAberto" class="sol">
        <label>Exame<select v-model="nova.nome" class="inp"><option v-for="c in CATALOGO" :key="c.nome">{{ c.nome }}</option></select></label>
        <label>Prioridade<select v-model="nova.prioridade" class="inp"><option value="rotina">Rotina</option><option value="urgente">Urgente</option></select></label>
        <p class="sol__info">Material: <strong>{{ itemCat.material }}</strong> · Jejum: <strong>{{ itemCat.jejum }}</strong> · SIGTAP <span class="mono-num">{{ itemCat.sigtap }}</span></p>
        <label class="full">Justificativa clínica (obrigatória)<input v-model="nova.justificativa" class="inp" /></label>
        <label>CID<input v-model="nova.cid" class="inp" placeholder="Ex.: A41.9" /></label>
        <div class="sol__acoes"><UiButton variant="ghost" size="sm" @click="formAberto = false">Cancelar</UiButton><UiButton size="sm" :disabled="!nova.justificativa.trim()" @click="solicitar">Solicitar</UiButton></div>
      </div>
    </UiCard>

    <UiCard title="Exames aguardando" :subtitle="`${pendentes.length} exame(s) solicitado(s) ou aguardando realização`">
      <ul v-if="pendentes.length" class="exame-list">
        <li v-for="e in pendentes" :key="e.id">
          <span class="exame-icon"><component :is="e.tipo === 'imagem' ? ImageIcon : FlaskConical" :size="16" /></span>
          <div class="exame-info">
            <strong>{{ e.nome }}</strong>
            <span>Solicitado por {{ e.solicitadoPor }}<template v-if="e.material"> · {{ e.material }}</template><template v-if="e.coleta"> · coletado por {{ e.coleta.por }}</template></span>
          </div>
          <UiBadge v-if="e.prioridade === 'urgente'" tone="critical" size="sm">Urgente</UiBadge>
          <UiButton v-if="e.status === 'solicitado' && e.tipo === 'laboratorial'" size="sm" variant="secondary" @click="registrarColeta(e)">Registrar coleta</UiButton>
          <UiBadge :tone="STATUS_EXAME_META[e.status].tone as any" size="sm">{{ STATUS_EXAME_META[e.status].label }}</UiBadge>
        </li>
      </ul>
      <UiEmptyState v-else title="Nenhum exame pendente" />
    </UiCard>

    <UiCard title="Resultados disponíveis">
      <template v-if="disponiveis.length">
        <div v-for="e in disponiveis" :key="e.id" class="resultado" :class="{ 'is-critico': e.status === 'resultado_critico' }">
          <div class="resultado__head">
            <strong>{{ e.nome }}</strong>
            <UiBadge :tone="STATUS_EXAME_META[e.status].tone as any" size="sm">{{ STATUS_EXAME_META[e.status].label }}</UiBadge>
          </div>
          <table v-if="e.resultados?.length" class="resultado__table">
            <thead><tr><th>Parâmetro</th><th>Valor</th><th>Referência</th></tr></thead>
            <tbody>
              <tr v-for="r in e.resultados" :key="r.parametro" :class="{ 'is-alterado': r.alterado, 'is-critico': r.critico }">
                <td>{{ r.parametro }}</td>
                <td class="mono-num">{{ r.valor }} {{ r.unidade }}</td>
                <td>{{ r.referencia }}</td>
              </tr>
            </tbody>
          </table>
          <p v-if="e.laudo" class="resultado__laudo">{{ e.laudo }}</p>
          <UiButton v-if="e.tipo === 'imagem'" size="sm" variant="secondary" @click="pacsAberto = e">Abrir imagens (PACS)</UiButton>
          <div v-if="e.status === 'resultado_critico'" class="ciencia">
            <template v-if="e.cienciaCritico">Ciência registrada por {{ e.cienciaCritico.por }} — comunicado a {{ e.cienciaCritico.comunicadoA }}</template>
            <template v-else>
              <input v-model="comunicadoA" class="inp" placeholder="Comunicado a (médico)" aria-label="Comunicado a" />
              <UiButton size="sm" @click="darCiencia(e)">Registrar ciência do crítico</UiButton>
            </template>
          </div>
        </div>
      </template>
      <UiEmptyState v-else title="Nenhum resultado disponível ainda" />
    </UiCard>

    <UiCard v-if="comHistorico.length" title="Comparação de resultados ao longo do tempo">
      <div v-for="e in comHistorico" :key="e.id" class="historico">
        <strong>{{ e.nome }}{{ e.resultados?.[0]?.parametro ? ` — ${e.resultados[0].parametro}` : '' }}</strong>
        <div class="historico__trend mono-num">
          <template v-for="(h, i) in e.historicoParametro" :key="h.data">
            <span :class="{ 'is-last': i === (e.historicoParametro!.length - 1) }">{{ h.valor }}</span>
            <span v-if="i < e.historicoParametro!.length - 1" class="historico__arrow">→</span>
          </template>
        </div>
      </div>
    </UiCard>
    <div v-if="pacsAberto" class="pacs" role="dialog" aria-label="Visualizador de imagens" @click.self="pacsAberto = null">
      <div class="pacs__box">
        <div class="pacs__bar"><strong>{{ pacsAberto.nome }}</strong><span>Visualizador DICOM simulado</span>
          <label>Janela <input v-model.number="brilho" type="range" min="40" max="180" /></label>
          <UiButton size="sm" variant="ghost" @click="pacsAberto = null">Fechar</UiButton></div>
        <div class="pacs__img" :style="{ filter: `brightness(${brilho}%) contrast(120%)` }"><div class="pacs__torax" /></div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.inp { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 6px 8px; font-family: inherit; font-size: 13px; width: 100%; }
.sol { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-3); }
.sol label { display: flex; flex-direction: column; gap: 4px; font-size: 12.5px; color: var(--color-ink-soft); }
.sol .full, .sol__info, .sol__acoes { grid-column: 1 / -1; }
.sol__info { font-size: 12.5px; color: var(--color-ink-soft); }
.sol__acoes { display: flex; justify-content: flex-end; gap: 8px; }
.ciencia { display: flex; gap: 8px; align-items: center; margin-top: 8px; font-size: 12.5px; color: var(--color-critical); font-weight: 600; }
.ciencia .inp { max-width: 240px; }
.pacs { position: fixed; inset: 0; background: rgb(0 0 0 / .6); display: flex; align-items: center; justify-content: center; z-index: 50; }
.pacs__box { background: #111; color: #ddd; border-radius: 10px; width: min(720px, 94vw); overflow: hidden; }
.pacs__bar { display: flex; align-items: center; gap: 12px; padding: 10px 14px; font-size: 12.5px; }
.pacs__bar span { color: #888; flex: 1; }
.pacs__img { height: 420px; display: flex; align-items: center; justify-content: center; background: #000; }
.pacs__torax { width: 300px; height: 360px; border-radius: 45% 45% 20% 20%; background: radial-gradient(ellipse 30% 45% at 32% 50%, #222 60%, transparent 62%), radial-gradient(ellipse 30% 45% at 68% 50%, #222 60%, transparent 62%), linear-gradient(#bbb, #777); }
.exames { display: flex; flex-direction: column; gap: var(--space-4); }

.exame-list { display: flex; flex-direction: column; gap: var(--space-2); }
.exame-list li { display: flex; align-items: center; gap: 12px; padding: 10px; border: 1px solid var(--color-border); border-radius: var(--radius-md); }
.exame-icon { width: 32px; height: 32px; border-radius: 8px; background: var(--color-info-soft); color: var(--color-info); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.exame-info { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.exame-info strong { font-size: 13.5px; }
.exame-info span { font-size: 12px; color: var(--color-ink-soft); }

.resultado { border-top: 1px solid var(--color-border); padding: var(--space-3) 0; }
.resultado:first-child { border-top: none; padding-top: 0; }
.resultado.is-critico { background: var(--color-critical-soft); border-radius: var(--radius-md); padding: var(--space-3); margin: 0 -4px; }
.resultado__head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; }

.resultado__table { width: 100%; border-collapse: collapse; font-size: 12.5px; }
.resultado__table th { text-align: left; color: var(--color-ink-faint); font-size: 11px; text-transform: uppercase; padding: 4px 8px; }
.resultado__table td { padding: 6px 8px; border-top: 1px solid var(--color-border); }
.resultado__table tr.is-alterado td:nth-child(2) { color: var(--color-warning); font-weight: 700; }
.resultado__table tr.is-critico td:nth-child(2) { color: var(--color-critical); font-weight: 700; }
.resultado__laudo { font-size: 12.5px; color: var(--color-ink-soft); margin-top: 8px; }

.historico { padding: var(--space-3) 0; border-top: 1px solid var(--color-border); }
.historico:first-child { border-top: none; padding-top: 0; }
.historico strong { font-size: 13px; display: block; margin-bottom: 6px; }
.historico__trend { font-size: 14px; display: flex; flex-wrap: wrap; align-items: center; gap: 4px; color: var(--color-ink-soft); }
.historico__trend .is-last { color: var(--color-primary); font-weight: 700; }
.historico__arrow { color: var(--color-ink-faint); }
</style>
