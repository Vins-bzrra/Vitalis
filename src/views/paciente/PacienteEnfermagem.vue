<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Plus, X, Droplets, Cable, Bandage, ClipboardCheck } from 'lucide-vue-next'
import type { Atendimento, DispositivoInvasivo, LesaoCurativo, Paciente } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import FormField from '@/components/form/FormField.vue'
import DitadoButton from '@/components/clinical/DitadoButton.vue'
import { classificarBraden, classificarFugulin, classificarMorse } from '@/utils/escoresClinicos'
import EscalaAvaliacao from '@/components/clinical/EscalaAvaliacao.vue'
import { BRADEN, MORSE, FUGULIN, planoPorEscala, type DefinicaoEscala } from '@/config/escalasEnfermagem'
import { sugerirRespostas } from '@/utils/sugestaoEscalas'
import { assinarSimulado } from '@/utils/apoioDecisao'
import { formatarDataHora } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'
import { usePermissions } from '@/composables/usePermissions'
import { auditService } from '@/services/auditService'

const props = defineProps<{ paciente: Paciente; atendimento: Atendimento | null }>()
const auth = useAuthStore()
const { can } = usePermissions()
const podeRegistrar = computed(() => can('evolucao_enfermagem.criar') || can('sinais_vitais.registrar'))

const AGORA = new Date('2026-09-25T12:00:00')
const agoraIso = () => AGORA.toISOString()

// ---- Escalas de avaliação ---------------------------------------------------
// O enfermeiro escolhe o descritor observado em cada item; o total só existe
// quando todos os itens foram avaliados. O prontuário sugere respostas.
type ChaveEscala = 'braden' | 'morse' | 'fugulin'
const DEFS: Record<ChaveEscala, DefinicaoEscala> = { braden: BRADEN, morse: MORSE, fugulin: FUGULIN }
const CLASSIFICA: Record<ChaveEscala, (n: number) => { label: string; tone: string }> = { braden: classificarBraden, morse: classificarMorse, fugulin: classificarFugulin }
const escalaAtiva = ref<ChaveEscala>('braden')
const respostas = reactive<Record<ChaveEscala, Record<string, number>>>({ braden: {}, morse: {}, fugulin: {} })
const sugestoes = computed(() => props.atendimento ? sugerirRespostas(props.paciente, props.atendimento) : { braden: {}, morse: {}, fugulin: {} })
const totalDe = (k: ChaveEscala) => DEFS[k].itens.every((i) => respostas[k][i.chave] !== undefined)
  ? DEFS[k].itens.reduce((s, i) => s + respostas[k][i.chave], 0) : null
const braden = computed(() => totalDe('braden'))
const morse = computed(() => totalDe('morse'))
const fugulin = computed(() => totalDe('fugulin'))
const totais = computed(() => ({ braden: braden.value, morse: morse.value, fugulin: fugulin.value }))

// Última avaliação registrada (evoluções mais recentes vêm primeiro).
const ultima = computed(() => props.atendimento?.evolucoesEnfermagem.find((e) => e.escalasEstruturadas))
const anteriorDe = (k: ChaveEscala) => ultima.value?.escalasEstruturadas?.[k]
const horasDesdeUltima = computed(() => {
  const e = ultima.value; if (!e) return null
  const quando = e.escalasEstruturadas?.avaliadoEm ?? `${e.data}T${e.hora}:00`
  return Math.floor((AGORA.getTime() - new Date(quando).getTime()) / 3_600_000)
})
const reavaliar = computed(() => horasDesdeUltima.value === null || horasDesdeUltima.value >= 24)

const planoSugerido = computed(() => (Object.keys(DEFS) as ChaveEscala[])
  .flatMap((k) => totais.value[k] === null ? [] : planoPorEscala(k, totais.value[k]!).map((m) => ({ escala: DEFS[k].nome, medida: m }))))
function adicionarPlano(m: string) { if (!sae.intervencoes.includes(m)) sae.intervencoes.push(m) }

const avisoEscala = ref('')
async function registrarAvaliacao() {
  if (!props.atendimento) return
  const completas = (Object.keys(DEFS) as ChaveEscala[]).filter((k) => totais.value[k] !== null)
  if (!completas.length) return
  const quem = auth.usuario?.nome ?? '—'
  const resumo = completas.map((k) => `${DEFS[k].nome} ${totais.value[k]} (${CLASSIFICA[k](totais.value[k]!).label})`).join(' · ')
  props.atendimento.evolucoesEnfermagem.unshift({
    id: `eve-${Date.now().toString(36)}`, data: AGORA.toISOString().slice(0, 10), hora: AGORA.toTimeString().slice(0, 5),
    profissional: quem, texto: `Avaliação de escalas: ${resumo}.`, cuidadosRealizados: [],
    escalasEstruturadas: {
      ...Object.fromEntries(completas.map((k) => [k, totais.value[k]])),
      respostas: Object.fromEntries(completas.map((k) => [k, { ...respostas[k] }])),
      avaliadoEm: AGORA.toISOString(), avaliadoPor: quem,
    },
    assinatura: assinarSimulado(resumo, quem, auth.usuario?.registro),
  })
  if (auth.usuario) await auditService.registrar({ usuario: quem, perfil: auth.usuario.perfil, acao: 'Registrou avaliação de escalas de enfermagem', entidade: 'Paciente', entidadeId: props.paciente.id, detalhes: resumo })
  avisoEscala.value = `Avaliação registrada: ${resumo}.`
  completas.forEach((k) => { respostas[k] = {} })
}

// ---- Balanço hídrico ---------------------------------------------------------
const turno = ref<'M' | 'T' | 'N'>('T')
const entradas = reactive<{ descricao: string; ml: number }[]>([])
const saidas = reactive<{ descricao: string; ml: number }[]>([])
const novaEntrada = reactive({ descricao: 'Soroterapia', ml: 0 })
const novaSaida = reactive({ descricao: 'Diurese', ml: 0 })
const total = (xs: { ml: number }[]) => xs.reduce((s, x) => s + x.ml, 0)
const saldo = computed(() => total(entradas) - total(saidas))
function addEntrada() { if (novaEntrada.ml > 0) { entradas.push({ ...novaEntrada }); novaEntrada.ml = 0 } }
function addSaida() { if (novaSaida.ml > 0) { saidas.push({ ...novaSaida }); novaSaida.ml = 0 } }

// ---- SAE (NANDA / NIC / NOC) -------------------------------------------------
const SUGESTOES_NANDA = [
  'Troca de gases prejudicada (00030)', 'Risco de queda (00155)', 'Risco de lesão por pressão (00249)',
  'Risco de infecção (00004)', 'Dor aguda (00132)', 'Risco de glicemia instável (00179)',
  'Mobilidade física prejudicada (00085)', 'Volume de líquidos excessivo (00026)', 'Ansiedade (00146)',
]
type CampoSae = 'diagnosticos' | 'intervencoes' | 'resultadosEsperados'
const CAMPOS_SAE: { key: CampoSae; label: string }[] = [
  { key: 'diagnosticos', label: 'Diagnósticos (NANDA-I)' },
  { key: 'intervencoes', label: 'Intervenções (NIC)' },
  { key: 'resultadosEsperados', label: 'Resultados (NOC)' },
]
const sae = reactive<Record<CampoSae, string[]>>({ diagnosticos: [], intervencoes: [], resultadosEsperados: [] })
const saeInput = reactive<Record<CampoSae, string>>({ diagnosticos: '', intervencoes: '', resultadosEsperados: '' })
function addSae(campo: CampoSae) {
  const v = saeInput[campo].trim()
  if (v && !sae[campo].includes(v)) sae[campo].push(v)
  saeInput[campo] = ''
}

// Sugestões automáticas a partir das escalas.
const diagnosticosSugeridos = computed(() => {
  const s: string[] = []
  if (braden.value !== null && braden.value <= 14) s.push('Risco de lesão por pressão (00249)')
  if (morse.value !== null && morse.value >= 45) s.push('Risco de queda (00155)')
  if ((props.atendimento?.dispositivos ?? []).some((d) => !d.removidoEm)) s.push('Risco de infecção (00004)')
  return s.filter((x) => !sae.diagnosticos.includes(x))
})

const texto = ref('')
const cuidados = ref('')
const aviso = ref('')

async function registrarEvolucao() {
  if (!props.atendimento || !texto.value.trim()) return
  props.atendimento.evolucoesEnfermagem.unshift({
    id: `eve-${Date.now().toString(36)}`, data: AGORA.toISOString().slice(0, 10), hora: AGORA.toTimeString().slice(0, 5),
    profissional: auth.usuario?.nome ?? '—', texto: texto.value.trim(),
    cuidadosRealizados: cuidados.value.split(',').map((x) => x.trim()).filter(Boolean),
    balanco: entradas.length || saidas.length ? { turno: turno.value, entradas: [...entradas], saidas: [...saidas] } : undefined,
    sae: sae.diagnosticos.length ? { diagnosticos: [...sae.diagnosticos], intervencoes: [...sae.intervencoes], resultadosEsperados: [...sae.resultadosEsperados] } : undefined,
    assinatura: assinarSimulado(texto.value, auth.usuario?.nome ?? '—', auth.usuario?.registro),
  })
  if (auth.usuario) {
    await auditService.registrar({ usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: 'Registrou evolução de enfermagem', entidade: 'Paciente', entidadeId: props.paciente.id, detalhes: `Saldo hídrico ${saldo.value} mL.` })
  }
  texto.value = ''; cuidados.value = ''; entradas.splice(0); saidas.splice(0)
  aviso.value = 'Evolução de enfermagem registrada e assinada (simulação).'
  setTimeout(() => { aviso.value = '' }, 3000)
}

// ---- Dispositivos invasivos ---------------------------------------------------
const TIPOS_DISP: DispositivoInvasivo['tipo'][] = ['CVC', 'PICC', 'AVP', 'SVD', 'SNE', 'TOT', 'TQT', 'Dreno', 'Outro']
// Dias a partir dos quais o dispositivo deve ser reavaliado (referência CCIH, simplificada).
const LIMITE_DIAS: Partial<Record<DispositivoInvasivo['tipo'], number>> = { AVP: 4, SVD: 7, CVC: 14, SNE: 30, TOT: 14 }
const novoDisp = reactive({ tipo: 'AVP' as DispositivoInvasivo['tipo'], local: '' })
const diasDe = (d: DispositivoInvasivo) => Math.floor(((d.removidoEm ? new Date(d.removidoEm) : AGORA).getTime() - new Date(d.inseridoEm).getTime()) / 86_400_000)
const precisaReavaliar = (d: DispositivoInvasivo) => { const lim = LIMITE_DIAS[d.tipo]; return lim !== undefined && diasDe(d) >= lim }
const ativos = computed(() => (props.atendimento?.dispositivos ?? []).filter((d) => !d.removidoEm))
const removidos = computed(() => (props.atendimento?.dispositivos ?? []).filter((d) => d.removidoEm))
function inserirDispositivo() {
  if (!props.atendimento || !novoDisp.local.trim()) return
  props.atendimento.dispositivos ??= []
  props.atendimento.dispositivos.push({ id: `disp-${Date.now().toString(36)}`, tipo: novoDisp.tipo, local: novoDisp.local, inseridoEm: agoraIso(), inseridoPor: auth.usuario?.nome ?? '—' })
  novoDisp.local = ''
}
function removerDispositivo(d: DispositivoInvasivo) { d.removidoEm = agoraIso() }

// ---- Lesões / curativos --------------------------------------------------------
const novaLesao = reactive<Omit<LesaoCurativo, 'id'>>({ tipo: 'lesao_pressao', local: '', estagio: '', cobertura: '', trocaEm: '2026-09-27' })
const TIPO_LESAO: Record<LesaoCurativo['tipo'], string> = { lesao_pressao: 'Lesão por pressão', ferida_operatoria: 'Ferida operatória', queimadura: 'Queimadura', outra: 'Outra' }
function registrarLesao() {
  if (!props.atendimento || !novaLesao.local.trim()) return
  props.atendimento.lesoes ??= []
  props.atendimento.lesoes.push({ ...novaLesao, id: `les-${Date.now().toString(36)}` })
  novaLesao.local = ''; novaLesao.cobertura = ''; novaLesao.estagio = ''
}
</script>

<template>
  <div v-if="atendimento" class="enf">
    <UiCard title="Escalas de avaliação" subtitle="Escolha o descritor que corresponde ao que você observou. A pontuação é calculada a partir das escolhas.">
      <template #actions>
        <UiBadge v-if="reavaliar" tone="warning" size="sm">{{ horasDesdeUltima === null ? 'Sem avaliação registrada' : `Reavaliar — última há ${horasDesdeUltima}h` }}</UiBadge>
        <span v-else class="ult">Última por {{ ultima?.escalasEstruturadas?.avaliadoPor ?? ultima?.profissional }} há {{ horasDesdeUltima }}h</span>
      </template>
      <div class="resumo-esc" role="tablist">
        <button v-for="(def, k) in DEFS" :key="k" type="button" role="tab" :aria-selected="escalaAtiva === k" class="tile" :class="{ 'is-on': escalaAtiva === k }" @click="escalaAtiva = k">
          <span class="tile__nome">{{ def.nome }}</span>
          <template v-if="totais[k] !== null">
            <strong class="tile__total mono-num">{{ totais[k] }}</strong>
            <UiBadge :tone="CLASSIFICA[k](totais[k]!).tone as any" size="sm">{{ CLASSIFICA[k](totais[k]!).label }}</UiBadge>
          </template>
          <template v-else>
            <strong class="tile__total is-pend mono-num">{{ Object.keys(respostas[k]).length }}/{{ def.itens.length }}</strong>
            <span class="tile__obj">itens avaliados</span>
          </template>
          <span v-if="anteriorDe(k) !== undefined" class="tile__ant">
            Anterior: {{ anteriorDe(k) }}<template v-if="totais[k] !== null && totais[k] !== anteriorDe(k)">
              <b :class="(k === 'braden' ? totais[k]! < anteriorDe(k)! : totais[k]! > anteriorDe(k)!) ? 'pior' : 'melhor'">
                {{ totais[k]! > anteriorDe(k)! ? '▲' : '▼' }} {{ Math.abs(totais[k]! - anteriorDe(k)!) }}</b></template>
          </span>
        </button>
      </div>
      <p class="obj">{{ DEFS[escalaAtiva].objetivo }}</p>
      <EscalaAvaliacao v-model="respostas[escalaAtiva]" :definicao="DEFS[escalaAtiva]" :sugestoes="sugestoes[escalaAtiva]"
        :anterior="ultima?.escalasEstruturadas?.respostas?.[escalaAtiva]" :key="escalaAtiva" />

      <div v-if="planoSugerido.length" class="plano">
        <h4>Medidas indicadas pela classificação</h4>
        <ul><li v-for="p in planoSugerido" :key="p.escala + p.medida">
          <UiBadge tone="neutral" size="sm">{{ p.escala }}</UiBadge><span>{{ p.medida }}</span>
          <button v-if="!sae.intervencoes.includes(p.medida)" type="button" @click="adicionarPlano(p.medida)">+ Adicionar à SAE</button>
          <em v-else>Na SAE</em>
        </li></ul>
      </div>
      <div v-if="podeRegistrar" class="esc-rodape">
        <span class="aviso" role="status">{{ avisoEscala }}</span>
        <UiButton :disabled="braden === null && morse === null && fugulin === null" @click="registrarAvaliacao">Registrar avaliação</UiButton>
      </div>
    </UiCard>

    <UiCard title="Balanço hídrico" :subtitle="`Turno ${turno === 'M' ? 'manhã' : turno === 'T' ? 'tarde' : 'noite'}`">
      <template #actions>
        <select v-model="turno" class="mini-select" aria-label="Turno"><option value="M">Manhã</option><option value="T">Tarde</option><option value="N">Noite</option></select>
      </template>
      <div class="bh">
        <div class="bh__col">
          <h4><Droplets :size="14" /> Entradas — <span class="mono-num">{{ total(entradas) }} mL</span></h4>
          <ul><li v-for="(e, i) in entradas" :key="i">{{ e.descricao }} <span class="mono-num">{{ e.ml }} mL</span></li></ul>
          <div class="bh__add">
            <select v-model="novaEntrada.descricao" aria-label="Tipo de entrada"><option>Soroterapia</option><option>Medicação EV</option><option>Via oral</option><option>Dieta enteral</option><option>Hemoderivado</option></select>
            <input v-model.number="novaEntrada.ml" type="number" min="0" placeholder="mL" aria-label="Volume de entrada em mL" />
            <UiButton size="sm" variant="secondary" aria-label="Adicionar entrada" @click="addEntrada"><Plus :size="13" /></UiButton>
          </div>
        </div>
        <div class="bh__col">
          <h4><Droplets :size="14" /> Saídas — <span class="mono-num">{{ total(saidas) }} mL</span></h4>
          <ul><li v-for="(e, i) in saidas" :key="i">{{ e.descricao }} <span class="mono-num">{{ e.ml }} mL</span></li></ul>
          <div class="bh__add">
            <select v-model="novaSaida.descricao" aria-label="Tipo de saída"><option>Diurese</option><option>Vômito</option><option>Dreno</option><option>Evacuação</option><option>Perdas insensíveis</option></select>
            <input v-model.number="novaSaida.ml" type="number" min="0" placeholder="mL" aria-label="Volume de saída em mL" />
            <UiButton size="sm" variant="secondary" aria-label="Adicionar saída" @click="addSaida"><Plus :size="13" /></UiButton>
          </div>
        </div>
        <div class="bh__saldo" :class="{ 'is-pos': saldo > 0, 'is-neg': saldo < 0 }">Saldo <strong class="mono-num">{{ saldo > 0 ? '+' : '' }}{{ saldo }} mL</strong></div>
      </div>
    </UiCard>

    <UiCard title="Processo de enfermagem (SAE)" subtitle="Resolução COFEN 736/2024 — diagnósticos NANDA-I, intervenções NIC e resultados NOC">
      <div v-if="diagnosticosSugeridos.length" class="sae__sug">
        <span>Sugeridos pelas escalas:</span>
        <button v-for="d in diagnosticosSugeridos" :key="d" type="button" @click="sae.diagnosticos.push(d)">+ {{ d }}</button>
      </div>
      <div class="sae">
        <div v-for="c in CAMPOS_SAE" :key="c.key" class="sae__col">
          <h4>{{ c.label }}</h4>
          <ul><li v-for="(x, i) in sae[c.key]" :key="x">{{ x }} <button :aria-label="`Remover ${x}`" @click="sae[c.key].splice(i, 1)"><X :size="12" /></button></li></ul>
          <div class="sae__add">
            <input v-model="saeInput[c.key]" :list="c.key === 'diagnosticos' ? 'nanda' : undefined" type="text" placeholder="Adicionar..." :aria-label="c.label" @keyup.enter="addSae(c.key)" />
            <UiButton size="sm" variant="secondary" :aria-label="`Adicionar ${c.label}`" @click="addSae(c.key)"><Plus :size="13" /></UiButton>
          </div>
        </div>
      </div>
      <datalist id="nanda"><option v-for="n in SUGESTOES_NANDA" :key="n" :value="n" /></datalist>
    </UiCard>

    <UiCard v-if="podeRegistrar" title="Registrar evolução de enfermagem" subtitle="Inclui as escalas, o balanço e a SAE acima">
      <div class="evo-form">
        <div class="evo-form__bar"><DitadoButton @texto="(t: string) => texto += t" /></div>
        <textarea v-model="texto" rows="4" placeholder="Evolução de enfermagem..." aria-label="Texto da evolução de enfermagem" />
        <FormField label="Cuidados realizados" hint="Separe por vírgula">
          <input v-model="cuidados" type="text" placeholder="Banho no leito, mudança de decúbito, curativo CVC" />
        </FormField>
        <div class="evo-form__footer">
          <span class="aviso" role="status">{{ aviso }}</span>
          <UiButton :disabled="!texto.trim()" @click="registrarEvolucao"><template #icon><ClipboardCheck :size="14" /></template> Registrar e assinar</UiButton>
        </div>
      </div>
    </UiCard>

    <UiCard title="Dispositivos invasivos" :subtitle="`${ativos.length} ativo(s) — dias de uso para controle de infecção`">
      <ul v-if="ativos.length" class="disp">
        <li v-for="d in ativos" :key="d.id" :class="{ 'is-alerta': precisaReavaliar(d) }">
          <Cable :size="15" />
          <div><strong>{{ d.tipo }}</strong> — {{ d.local }}<span>Inserido {{ formatarDataHora(d.inseridoEm) }} por {{ d.inseridoPor }}</span></div>
          <UiBadge :tone="precisaReavaliar(d) ? 'critical' : 'neutral'" size="sm">D{{ diasDe(d) }}<template v-if="precisaReavaliar(d)"> · reavaliar</template></UiBadge>
          <UiButton v-if="podeRegistrar" size="sm" variant="ghost" @click="removerDispositivo(d)">Retirar</UiButton>
        </li>
      </ul>
      <UiEmptyState v-else title="Nenhum dispositivo ativo" />
      <p v-if="removidos.length" class="disp__hist">Retirados: {{ removidos.map((d) => `${d.tipo} (D${diasDe(d)})`).join(', ') }}</p>
      <div v-if="podeRegistrar" class="inline-add">
        <select v-model="novoDisp.tipo" aria-label="Tipo de dispositivo"><option v-for="t in TIPOS_DISP" :key="t">{{ t }}</option></select>
        <input v-model="novoDisp.local" type="text" placeholder="Local de inserção" aria-label="Local de inserção" />
        <UiButton size="sm" variant="secondary" @click="inserirDispositivo"><template #icon><Plus :size="13" /></template> Registrar inserção</UiButton>
      </div>
    </UiCard>

    <UiCard title="Lesões e curativos">
      <ul v-if="atendimento.lesoes?.length" class="disp">
        <li v-for="l in atendimento.lesoes" :key="l.id">
          <Bandage :size="15" />
          <div><strong>{{ TIPO_LESAO[l.tipo] }}<template v-if="l.estagio"> — {{ l.estagio }}</template></strong> · {{ l.local }}
            <span>Cobertura: {{ l.cobertura }} · próxima troca {{ l.trocaEm.split('-').reverse().join('/') }}<template v-if="l.observacao"> · {{ l.observacao }}</template></span>
          </div>
        </li>
      </ul>
      <UiEmptyState v-else title="Nenhuma lesão registrada" />
      <div v-if="podeRegistrar" class="inline-add">
        <select v-model="novaLesao.tipo" aria-label="Tipo de lesão"><option v-for="(l, k) in TIPO_LESAO" :key="k" :value="k">{{ l }}</option></select>
        <input v-model="novaLesao.local" type="text" placeholder="Local" aria-label="Local da lesão" />
        <input v-model="novaLesao.estagio" type="text" placeholder="Estágio" aria-label="Estágio" />
        <input v-model="novaLesao.cobertura" type="text" placeholder="Cobertura" aria-label="Cobertura" />
        <input v-model="novaLesao.trocaEm" type="date" aria-label="Próxima troca" />
        <UiButton size="sm" variant="secondary" @click="registrarLesao"><template #icon><Plus :size="13" /></template> Registrar</UiButton>
      </div>
    </UiCard>
  </div>
  <UiEmptyState v-else title="Sem atendimento ativo" description="Os registros de enfermagem ficam vinculados a um atendimento." />
</template>

<style scoped>
.ult { font-size: 12px; color: var(--color-ink-faint); }
.resumo-esc { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; margin-bottom: 10px; }
.tile { display: flex; flex-direction: column; align-items: flex-start; gap: 4px; padding: 12px 14px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface, #fff); cursor: pointer; text-align: left; font-family: inherit; }
.tile.is-on { border: 1.5px solid var(--color-primary); background: var(--color-primary-softer); }
.tile__nome { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: .03em; color: var(--color-ink-soft); }
.tile__total { font-size: 24px; color: var(--color-ink); line-height: 1.1; }
.tile__total.is-pend { color: var(--color-ink-faint); }
.tile__obj, .tile__ant { font-size: 11.5px; color: var(--color-ink-faint); }
.tile__ant b { margin-left: 4px; }
.tile__ant .pior { color: var(--color-critical); }
.tile__ant .melhor { color: var(--color-success); }
.obj { font-size: 12.5px; color: var(--color-ink-soft); margin-bottom: 8px; }
.plano { margin-top: 14px; padding: 12px; background: var(--color-warning-soft); border-radius: var(--radius-md); }
.plano h4 { font-size: 13px; margin-bottom: 6px; }
.plano li { display: flex; align-items: center; gap: 8px; font-size: 13px; padding: 3px 0; flex-wrap: wrap; }
.plano li span { flex: 1; }
.plano button { background: none; border: none; color: var(--color-primary-dark); font-weight: 600; cursor: pointer; font-family: inherit; font-size: 12.5px; }
.plano em { font-size: 12px; color: var(--color-success); font-style: normal; font-weight: 600; }
.esc-rodape { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-top: 14px; }
@media (max-width: 720px) { .resumo-esc { grid-template-columns: 1fr; } }
.enf { display: flex; flex-direction: column; gap: var(--space-4); }

.mini-select { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 5px 8px; font-family: inherit; font-size: 12.5px; }
.bh { display: grid; grid-template-columns: 1fr 1fr; gap: var(--space-4); }
.bh__col h4 { display: flex; align-items: center; gap: 6px; font-size: 13px; margin-bottom: 6px; }
.bh__col ul { display: flex; flex-direction: column; gap: 3px; min-height: 24px; }
.bh__col li { display: flex; justify-content: space-between; font-size: 12.5px; padding: 3px 0; border-bottom: 1px dotted var(--color-border); }
.bh__add, .sae__add, .inline-add { display: flex; gap: 6px; margin-top: 8px; flex-wrap: wrap; }
.bh__add select, .bh__add input, .sae__add input, .inline-add select, .inline-add input { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 6px 8px; font-family: inherit; font-size: 12.5px; min-width: 0; }
.bh__add input { width: 80px; }
.sae__add input, .inline-add input { flex: 1; min-width: 120px; }
.bh__saldo { grid-column: 1 / -1; text-align: right; font-size: 14px; padding: 8px 12px; border-radius: var(--radius-sm); background: var(--color-bg); }
.bh__saldo.is-pos { color: var(--color-info); }
.bh__saldo.is-neg { color: var(--color-warning); }

.sae { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-4); }
.sae__col h4 { font-size: 12.5px; margin-bottom: 6px; }
.sae__col li { display: flex; justify-content: space-between; gap: 6px; font-size: 12.5px; padding: 4px 8px; background: var(--color-primary-softer); border-radius: 6px; margin-bottom: 4px; }
.sae__col li button { background: none; border: none; cursor: pointer; color: var(--color-ink-faint); }
.sae__sug { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; margin-bottom: var(--space-3); font-size: 12px; color: var(--color-ink-soft); }
.sae__sug button { background: var(--color-warning-soft); color: var(--color-warning); border: none; border-radius: 100px; padding: 4px 10px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; }

.evo-form { display: flex; flex-direction: column; gap: var(--space-3); }
.evo-form textarea { width: 100%; border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm); padding: 10px 12px; font-family: inherit; font-size: 14px; }
.evo-form__footer { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.aviso { font-size: 12.5px; color: var(--color-success); font-weight: 600; }

.disp { display: flex; flex-direction: column; gap: 6px; }
.disp li { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border: 1px solid var(--color-border); border-radius: var(--radius-md); flex-wrap: wrap; }
.disp li.is-alerta { border-color: var(--color-critical); background: #FFF8F9; }
.disp li div { flex: 1; min-width: 180px; font-size: 13px; }
.disp li div span { display: block; font-size: 11.5px; color: var(--color-ink-soft); }
.disp__hist { font-size: 11.5px; color: var(--color-ink-faint); margin-top: 8px; }

@media (max-width: 900px) {
  .sae { grid-template-columns: 1fr; }
  .bh { grid-template-columns: 1fr; }
}
</style>
