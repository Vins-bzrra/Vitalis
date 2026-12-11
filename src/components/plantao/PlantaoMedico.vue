<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { Plus, X, AlertTriangle } from 'lucide-vue-next'
import type { Atendimento, ItemIPass, Paciente, PassagemPlantao } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { operacaoService } from '@/services/operacaoService'
import { ATENDIMENTOS, PACIENTES } from '@/mock/pacientes'
import { HOJE } from '@/mock/operacao'
import { escorePrincipal } from '@/utils/escoresClinicos'
import { ehAntimicrobiano } from '@/utils/apoioDecisao'
import { calcularIdade } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'

// Passagem médica I-PASS: foco em diagnóstico, gravidade, pendências
// diagnósticas/terapêuticas e plano de contingência para o plantonista.
const auth = useAuthStore()
const plantoes = ref<PassagemPlantao[]>([])
const msg = ref('')
const erro = ref('')
const recebendo = ref<string | null>(null)
const sintese = ref('')
async function carregar() { plantoes.value = [...await operacaoService.listarPlantoes('medica')] }
onMounted(carregar)

const ATIVOS = ['internado', 'em_observacao', 'em_atendimento', 'aguardando_atendimento']
const pacientes = computed(() => ATENDIMENTOS.filter((a) => ATIVOS.includes(a.status))
  .map((a) => ({ a, p: PACIENTES.find((x) => x.id === a.pacienteId)! })).filter((x) => x.p))
const nome = (id: string) => PACIENTES.find((p) => p.id === id)?.nome ?? id

const GRAVIDADE = {
  estavel: { label: 'Estável', tone: 'success' as const },
  observacao: { label: 'Observação', tone: 'warning' as const },
  instavel: { label: 'Instável — atenção', tone: 'critical' as const },
}

const diasDesde = (data: string) => Math.max(1, Math.floor((new Date(`${HOJE}T12:00:00`).getTime() - new Date(data).getTime()) / 86_400_000) + 1)

/** Contexto que interessa ao médico — não entra escala de enfermagem, curativo ou balanço. */
function contexto(p: Paciente, a: Atendimento) {
  const v = a.triagens.at(-1)?.vitais
  const escore = v ? escorePrincipal(v, calcularIdade(p.dataNascimento)) : null
  const ativa = a.prescricoes.find((pr) => pr.status === 'ativa')
  const atb = (ativa?.itens ?? []).filter((i) => i.antimicrobiano || ehAntimicrobiano(i.medicamento))
    .map((i) => `${i.medicamento} D${diasDesde(ativa!.data)}`)
  return {
    escore,
    diagnosticos: a.diagnosticos.map((d) => `${d.nome} (${d.cid})${d.tipo === 'hipotese' ? ' — hipótese' : ''}`),
    atb,
    criticosSemCiencia: a.exames.filter((e) => e.status === 'resultado_critico' && !e.cienciaCritico).map((e) => e.nome),
    pendentes: a.exames.filter((e) => e.status === 'solicitado' || e.status === 'aguardando_realizacao').map((e) => e.nome),
    prescricaoVencida: !!ativa?.validaAte && ativa.validaAte < HOJE,
    onr: !!p.diretivas?.ordemNaoReanimar,
    alergiasGraves: p.resumoClinico.alergias.filter((x) => x.gravidade === 'grave').map((x) => x.substancia),
    plano: a.evolucoesMedicas.at(-1)?.planoTerapeutico ?? '',
  }
}

function rascunho(p: Paciente, a: Atendimento): ItemIPass {
  const c = contexto(p, a)
  const gravidade: ItemIPass['gravidade'] = c.escore?.nivel === 'alto' ? 'instavel' : c.escore?.nivel === 'medio' || c.criticosSemCiencia.length ? 'observacao' : 'estavel'
  const resumo = [
    `${calcularIdade(p.dataNascimento)}a, ${p.sexo.toLowerCase()}. ${a.internacao?.motivo ?? a.motivoEntrada}.`,
    c.diagnosticos.length ? `Dx: ${c.diagnosticos.join('; ')}.` : '',
    c.atb.length ? `ATB: ${c.atb.join(', ')}.` : '',
    c.plano ? `Plano: ${c.plano}` : '',
  ].filter(Boolean).join(' ')
  const acoes = [
    ...c.criticosSemCiencia.map((e) => ({ texto: `Avaliar resultado crítico: ${e}` })),
    ...c.pendentes.map((e) => ({ texto: `Checar resultado de ${e}` })),
    ...(c.prescricaoVencida ? [{ texto: 'Renovar prescrição (vencida)' }] : []),
  ]
  return { pacienteId: p.id, gravidade, resumo, acoes, contingencia: '' }
}

const itens = ref<ItemIPass[]>(pacientes.value.map(({ p, a }) => rascunho(p, a)))
const ctx = (id: string) => { const x = pacientes.value.find((y) => y.p.id === id); return x ? contexto(x.p, x.a) : null }
const novaAcao = ref<Record<string, string>>({})
function addAcao(i: ItemIPass) {
  const t = novaAcao.value[i.pacienteId]?.trim(); if (!t) return
  i.acoes.push({ texto: t }); novaAcao.value[i.pacienteId] = ''
}
const turno = ref<'M' | 'T' | 'N'>('T')
const ordenados = computed(() => [...itens.value].sort((a, b) => ['instavel', 'observacao', 'estavel'].indexOf(a.gravidade) - ['instavel', 'observacao', 'estavel'].indexOf(b.gravidade)))

async function entregar() {
  erro.value = ''
  const semContingencia = itens.value.filter((i) => i.gravidade !== 'estavel' && !i.contingencia.trim())
  if (semContingencia.length) { erro.value = `Defina o plano de contingência para pacientes não estáveis: ${semContingencia.map((i) => nome(i.pacienteId)).join(', ')}.`; return }
  await operacaoService.registrarPlantao({ categoria: 'medica', setor: 'Clínica Médica / UTI', turno: turno.value, data: HOJE, entreguePor: auth.usuario?.nome ?? '—', itens: [], itensMedicos: itens.value.map((i) => ({ ...i, acoes: i.acoes.map((x) => ({ ...x })) })) })
  await carregar()
  msg.value = 'Passagem médica registrada — aguardando síntese do plantonista que recebe.'
}

async function receber(p: PassagemPlantao) {
  erro.value = ''
  try {
    await operacaoService.receberPlantao(p.id, auth.usuario?.nome ?? '—', 'medica', sintese.value.trim())
    recebendo.value = null; sintese.value = ''
    await carregar()
  } catch (e) { erro.value = (e as Error).message }
}
</script>

<template>
  <div class="op">
    <UiCard title="Entregar plantão médico (I-PASS)" subtitle="Ordenado por gravidade. Pré-preenchido com diagnósticos, antimicrobianos, exames pendentes e plano terapêutico.">
      <template #actions><select v-model="turno" class="inp" aria-label="Turno"><option value="M">Manhã</option><option value="T">Tarde</option><option value="N">Noite</option></select></template>
      <article v-for="i in ordenados" :key="i.pacienteId" class="ipass" :class="`is-${i.gravidade}`">
        <header>
          <strong>{{ nome(i.pacienteId) }}</strong>
          <UiBadge v-if="ctx(i.pacienteId)?.escore" tone="neutral" size="sm">{{ ctx(i.pacienteId)!.escore!.nome }} {{ ctx(i.pacienteId)!.escore!.total }}</UiBadge>
          <UiBadge v-if="ctx(i.pacienteId)?.onr" tone="critical" size="sm">ONR</UiBadge>
          <UiBadge v-for="al in ctx(i.pacienteId)?.alergiasGraves" :key="al" tone="critical" size="sm">Alergia: {{ al }}</UiBadge>
        </header>
        <div class="ipass__row"><span class="ipass__l">I</span>
          <div class="seg"><button v-for="(g, k) in GRAVIDADE" :key="k" type="button" :class="{ on: i.gravidade === k, [`t-${k}`]: true }" @click="i.gravidade = k">{{ g.label }}</button></div>
        </div>
        <label class="ipass__row"><span class="ipass__l">P</span><textarea v-model="i.resumo" rows="3" class="inp" aria-label="Resumo do paciente" /></label>
        <div class="ipass__row"><span class="ipass__l">A</span>
          <div class="acoes">
            <div v-for="(ac, k) in i.acoes" :key="k" class="acao">
              <input v-model="ac.feita" type="checkbox" :aria-label="`Ação concluída: ${ac.texto}`" /><span :class="{ feita: ac.feita }">{{ ac.texto }}</span>
              <button type="button" class="x" :aria-label="`Remover ação ${ac.texto}`" @click="i.acoes.splice(k, 1)"><X :size="12" /></button>
            </div>
            <div class="acao-add"><input v-model="novaAcao[i.pacienteId]" class="inp" placeholder="Nova pendência para o próximo plantonista" @keyup.enter="addAcao(i)" />
              <UiButton size="sm" variant="secondary" aria-label="Adicionar ação" @click="addAcao(i)"><Plus :size="13" /></UiButton></div>
          </div>
        </div>
        <label class="ipass__row"><span class="ipass__l">S</span><input v-model="i.contingencia" class="inp" :placeholder="i.gravidade === 'estavel' ? 'Se... então... (opcional)' : 'Obrigatório: se piorar, o que fazer?'" aria-label="Consciência situacional e contingência" /></label>
      </article>
      <p v-if="!itens.length" class="muted">Nenhum paciente ativo.</p>
      <p v-if="erro" class="erro" role="alert"><AlertTriangle :size="13" /> {{ erro }}</p>
      <div class="form" style="justify-content: flex-end"><span class="ok">{{ msg }}</span><UiButton @click="entregar">Registrar passagem médica</UiButton></div>
      <p class="legenda">I — gravidade · P — resumo do paciente · A — lista de ações · S — consciência situacional e contingência · S — síntese de quem recebe</p>
    </UiCard>

    <UiCard title="Histórico de passagens médicas">
      <div v-for="p in plantoes" :key="p.id" class="hist">
        <div class="hist__head">
          <span><strong>Turno {{ p.turno }}</strong> · {{ p.data.split('-').reverse().join('/') }} · entregue por {{ p.entreguePor }} · {{ p.itensMedicos?.length ?? 0 }} paciente(s)</span>
          <UiBadge v-if="p.recebidoPor" tone="success" size="sm">Recebido por {{ p.recebidoPor }}</UiBadge>
          <UiButton v-else-if="recebendo !== p.id" size="sm" variant="secondary" @click="recebendo = p.id">Receber plantão</UiButton>
        </div>
        <ul class="hist__itens">
          <li v-for="i in p.itensMedicos" :key="i.pacienteId">
            <UiBadge :tone="GRAVIDADE[i.gravidade].tone" size="sm">{{ GRAVIDADE[i.gravidade].label }}</UiBadge>
            <strong>{{ nome(i.pacienteId) }}</strong> — {{ i.resumo }}
            <span v-if="i.acoes.length" class="muted"> Pendências: {{ i.acoes.filter(a => !a.feita).map(a => a.texto).join('; ') || 'nenhuma' }}.</span>
            <span v-if="i.sintese" class="sint">Síntese: {{ i.sintese }}</span>
          </li>
        </ul>
        <div v-if="recebendo === p.id" class="receber">
          <textarea v-model="sintese" rows="2" class="inp" placeholder="Síntese de quem recebe: repita o essencial e tire dúvidas (closed loop)" aria-label="Síntese de quem recebe" />
          <UiButton size="sm" :disabled="sintese.trim().length < 10" @click="receber(p)">Confirmar recebimento</UiButton>
        </div>
      </div>
    </UiCard>
  </div>
</template>

<style scoped src="@/views/operacao/op.css"></style>
<style scoped>
.ipass { border: 1px solid var(--color-border); border-left: 4px solid var(--color-success); border-radius: var(--radius-md); padding: 12px; margin-bottom: 10px; display: flex; flex-direction: column; gap: 8px; }
.ipass.is-observacao { border-left-color: var(--color-warning); }
.ipass.is-instavel { border-left-color: var(--color-critical); background: #FFF8F9; }
.ipass header { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.ipass__row { display: grid; grid-template-columns: 22px 1fr; gap: 8px; align-items: start; }
.ipass__l { font-weight: 800; color: var(--color-primary); padding-top: 6px; }
.ipass textarea, .ipass input.inp { width: 100%; }
.seg { display: flex; gap: 4px; flex-wrap: wrap; }
.seg button { border: 1px solid var(--color-border-strong); background: #fff; border-radius: 100px; padding: 4px 12px; font-size: 12px; cursor: pointer; font-family: inherit; }
.seg button.on.t-estavel { background: var(--color-success); color: #fff; border-color: transparent; }
.seg button.on.t-observacao { background: var(--color-warning); color: #fff; border-color: transparent; }
.seg button.on.t-instavel { background: var(--color-critical); color: #fff; border-color: transparent; }
.acoes { display: flex; flex-direction: column; gap: 4px; }
.acao { display: flex; align-items: center; gap: 6px; font-size: 13px; }
.acao .feita { text-decoration: line-through; color: var(--color-ink-faint); }
.acao .x { background: none; border: none; cursor: pointer; color: var(--color-ink-faint); }
.acao-add { display: flex; gap: 6px; }
.legenda { font-size: 11.5px; color: var(--color-ink-faint); margin-top: 8px; }
.hist { padding: 10px 0; border-top: 1px solid var(--color-border); font-size: 13px; }
.hist:first-child { border-top: none; }
.hist__head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.hist__itens li { margin-top: 6px; line-height: 1.5; }
.sint { display: block; color: var(--color-primary-dark); font-style: italic; }
.receber { display: flex; gap: 8px; align-items: flex-end; margin-top: 8px; }
.receber textarea { flex: 1; }
.erro { display: flex; gap: 6px; align-items: center; }
</style>
