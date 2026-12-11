<script setup lang="ts">
import { computed, nextTick, ref } from 'vue'
import { ScanLine, Check, CircleAlert, ShieldAlert, Clock, BedDouble, ChevronRight, X } from 'lucide-vue-next'
import type { AdministracaoMedicamento, Atendimento, Paciente } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import UiAvatar from '@/components/ui/UiAvatar.vue'
import UiEmptyState from '@/components/ui/UiEmptyState.vue'
import { ATENDIMENTOS, PACIENTES } from '@/mock/pacientes'
import { ehAltaVigilancia, principioAtivo } from '@/utils/apoioDecisao'
import { calcularIdade } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'
import { auditService } from '@/services/auditService'

// Fluxo pensado para o leitor de código de barras: um único campo recebe
// qualquer leitura. Pulseira → abre o paciente; medicamento → abre a dose
// correspondente já conferida. Os "certos" que o sistema consegue verificar
// são automáticos; o profissional só confirma o que exige o olho dele.
const auth = useAuthStore()
/** Mesmo princípio ativo (ignora quando o termo não é reconhecido). */
const mesmoPrincipio = (a: string, b: string) => { const x = principioAtivo(a); return x !== null && x === principioAtivo(b) }
const leitura = ref('')
const campo = ref<HTMLInputElement | null>(null)
const aviso = ref<{ tipo: 'ok' | 'erro'; texto: string } | null>(null)

const pacienteId = ref<string | null>(null)
const pulseiraConferida = ref(false)
const emChecagem = ref<string | null>(null)
const medConferido = ref(false)
const doseViaOk = ref(false)
const justificativaAtraso = ref('')
const segundoProfissional = ref('')
const naoAdministrar = ref(false)
const motivo = ref('Recusa do paciente')
const tick = ref(0) // força recomputar após mutações nos mocks

type Linha = { p: Paciente; a: Atendimento; pendentes: AdministracaoMedicamento[]; atrasadas: number }
const fila = computed<Linha[]>(() => { void tick.value
  return ATENDIMENTOS.map((a) => {
    const p = PACIENTES.find((x) => x.id === a.pacienteId)!
    const pendentes = a.administracoes.filter((m) => m.status === 'pendente' || m.status === 'atrasado')
      .sort((x, y) => (x.status === 'atrasado' ? -1 : 0) - (y.status === 'atrasado' ? -1 : 0) || x.horarioPrevisto.localeCompare(y.horarioPrevisto))
    return { p, a, pendentes, atrasadas: pendentes.filter((m) => m.status === 'atrasado').length }
  }).filter((l) => l.p && l.pendentes.length).sort((x, y) => y.atrasadas - x.atrasadas)
})
const atual = computed(() => { void tick.value; return fila.value.find((l) => l.p.id === pacienteId.value)
  ?? (pacienteId.value ? { p: PACIENTES.find((x) => x.id === pacienteId.value)!, a: ATENDIMENTOS.find((x) => x.pacienteId === pacienteId.value)!, pendentes: [], atrasadas: 0 } : null) })
const administradas = computed(() => { void tick.value; return (atual.value?.a.administracoes ?? []).filter((m) => m.status === 'administrado' || m.status === 'recusado') })
const dose = computed(() => atual.value?.pendentes.find((m) => m.id === emChecagem.value) ?? null)
const itemPrescrito = computed(() => atual.value?.a.prescricoes.flatMap((p) => p.itens).find((i) => i.id === dose.value?.prescricaoItemId))
const viaDe = (m: AdministracaoMedicamento) => atual.value?.a.prescricoes.flatMap((p) => p.itens).find((i) => i.id === m.prescricaoItemId)?.via ?? ''

const alergico = computed(() => !!dose.value && !!atual.value?.p.resumoClinico.alergias.some((al) =>
  mesmoPrincipio(dose.value!.medicamento, al.substancia) || dose.value!.medicamento.toLowerCase().includes(al.substancia.toLowerCase())))
const mav = computed(() => !!dose.value && ehAltaVigilancia(dose.value.medicamento))
const atrasada = computed(() => dose.value?.status === 'atrasado')

const certos = computed(() => [
  { nome: 'Paciente', ok: pulseiraConferida.value, detalhe: pulseiraConferida.value ? 'Pulseira lida' : 'Bipe a pulseira' },
  { nome: 'Medicamento', ok: medConferido.value, detalhe: medConferido.value ? 'Código confere' : 'Bipe a embalagem' },
  { nome: 'Dose', ok: doseViaOk.value, detalhe: dose.value?.dose ?? '' },
  { nome: 'Via', ok: doseViaOk.value, detalhe: itemPrescrito.value?.via ?? '' },
  { nome: 'Hora', ok: !atrasada.value || justificativaAtraso.value.trim().length >= 5, detalhe: atrasada.value ? `Atrasada (${dose.value?.horarioPrevisto})` : `Prevista ${dose.value?.horarioPrevisto}` },
])
const podeAdministrar = computed(() => !alergico.value && certos.value.every((c) => c.ok) && (!mav.value || segundoProfissional.value.trim().length >= 3))

function focarLeitor() { nextTick(() => campo.value?.focus()) }
function avisar(tipo: 'ok' | 'erro', texto: string) { aviso.value = { tipo, texto } }

function selecionarPaciente(id: string, porPulseira: boolean) {
  if (pacienteId.value !== id) fecharChecagem()
  pacienteId.value = id
  pulseiraConferida.value = porPulseira
}
function abrirChecagem(m: AdministracaoMedicamento, conferido = false) {
  fecharChecagem(); emChecagem.value = m.id; medConferido.value = conferido; aviso.value = null
}
function fecharChecagem() {
  emChecagem.value = null; medConferido.value = false; doseViaOk.value = false
  justificativaAtraso.value = ''; segundoProfissional.value = ''; naoAdministrar.value = false
}

/** Interpreta a leitura: pulseira (nº prontuário/código) ou medicamento. */
function processarLeitura() {
  const cod = leitura.value.trim(); leitura.value = ''
  if (!cod) return
  const p = PACIENTES.find((x) => [x.numeroProntuario, x.codigoPaciente, x.id].includes(cod))
  if (p) {
    if (pacienteId.value && pacienteId.value !== p.id && emChecagem.value) { avisar('erro', `Pulseira de ${p.nome} não corresponde ao paciente em checagem.`); return }
    selecionarPaciente(p.id, true); avisar('ok', `Pulseira conferida: ${p.nome}.`); return
  }
  if (!atual.value) { avisar('erro', 'Bipe primeiro a pulseira do paciente.'); return }
  const alvo = atual.value.pendentes.find((m) => mesmoPrincipio(m.medicamento, cod) || m.medicamento.toLowerCase().startsWith(cod.toLowerCase()))
  if (!alvo) { avisar('erro', `"${cod}" não está aprazado para ${atual.value.p.nome}. Não administre.`); return }
  if (emChecagem.value && emChecagem.value !== alvo.id) { avisar('erro', `Medicamento lido (${alvo.medicamento}) difere da dose em checagem.`); return }
  if (emChecagem.value) medConferido.value = true; else abrirChecagem(alvo, true)
  avisar('ok', `${alvo.medicamento} conferido com a prescrição.`)
}
// Demonstração sem leitor físico.
function simular(tipo: 'pulseira' | 'medicamento') {
  leitura.value = tipo === 'pulseira' ? (atual.value?.p ?? fila.value[0]?.p)?.numeroProntuario ?? '' : dose.value?.medicamento.split(' ')[0] ?? ''
  processarLeitura(); focarLeitor()
}

async function registrar() {
  const m = dose.value, l = atual.value
  if (!m || !l || !auth.usuario) return
  if (naoAdministrar.value) {
    m.status = 'recusado'; m.observacao = motivo.value; m.responsavel = auth.usuario.nome
  } else {
    if (!podeAdministrar.value) return
    m.status = 'administrado'; m.horarioReal = '12:00'; m.responsavel = auth.usuario.nome
    m.checagemBeiraLeito = { pulseira: true, medicamento: true, em: new Date().toISOString() }
    m.observacao = [atrasada.value ? `Atraso: ${justificativaAtraso.value}` : '', mav.value ? `Dupla checagem: ${segundoProfissional.value}` : ''].filter(Boolean).join(' · ') || undefined
  }
  await auditService.registrar({ usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: naoAdministrar.value ? 'Registrou medicação não administrada' : 'Administrou medicação com checagem beira-leito', entidade: 'Paciente', entidadeId: l.p.id, detalhes: `${m.medicamento} ${m.dose}${naoAdministrar.value ? ` — ${motivo.value}` : ''}` })
  avisar('ok', naoAdministrar.value ? `${m.medicamento} registrado como não administrado.` : `${m.medicamento} administrado e checado.`)
  fecharChecagem(); tick.value++; focarLeitor()
}
</script>

<template>
  <div class="chk">
    <header class="chk__head">
      <div><p class="eyebrow">Enfermagem</p><h1>Checagem beira-leito</h1></div>
      <form class="leitor" @submit.prevent="processarLeitura">
        <ScanLine :size="18" />
        <input ref="campo" v-model="leitura" autofocus placeholder="Bipe a pulseira ou o medicamento" aria-label="Leitura do código de barras" />
        <button type="button" class="leitor__sim" @click="simular(dose ? 'medicamento' : 'pulseira')">Simular leitura</button>
      </form>
    </header>
    <p v-if="aviso" class="aviso" :class="`is-${aviso.tipo}`" role="status">
      <component :is="aviso.tipo === 'ok' ? Check : CircleAlert" :size="15" /> {{ aviso.texto }}
      <button type="button" aria-label="Fechar aviso" @click="aviso = null"><X :size="13" /></button>
    </p>

    <div class="chk__grid">
      <UiCard title="Medicações no horário" :subtitle="`${fila.length} paciente(s) com doses pendentes`" class="chk__fila">
        <button v-for="l in fila" :key="l.p.id" class="fila-item" :class="{ 'is-on': l.p.id === pacienteId }" @click="selecionarPaciente(l.p.id, false)">
          <UiAvatar :nome="l.p.nome" :size="36" />
          <span class="fila-item__info"><strong>{{ l.p.nome }}</strong><span><BedDouble :size="12" /> {{ l.p.leitoAtual ?? l.a.setor }} · {{ l.pendentes.length }} dose(s)</span></span>
          <UiBadge v-if="l.atrasadas" tone="critical" size="sm">{{ l.atrasadas }} atrasada(s)</UiBadge>
          <ChevronRight :size="15" class="fila-item__seta" />
        </button>
        <UiEmptyState v-if="!fila.length" title="Nenhuma dose pendente" />
      </UiCard>

      <div class="chk__painel">
        <UiCard v-if="!atual">
          <UiEmptyState title="Bipe a pulseira do paciente" description="Ou escolha um paciente na lista ao lado. A administração só é liberada depois da leitura da pulseira." />
        </UiCard>

        <template v-else>
          <section class="pac">
            <UiAvatar :nome="atual.p.nome" :size="48" />
            <div class="pac__info">
              <strong>{{ atual.p.nome }}</strong>
              <span>{{ calcularIdade(atual.p.dataNascimento) }} anos · {{ atual.p.leitoAtual ?? atual.a.setor }} · Prontuário <span class="mono-num">{{ atual.p.numeroProntuario }}</span></span>
              <div class="pac__chips">
                <UiBadge v-for="al in atual.p.resumoClinico.alergias" :key="al.id" tone="critical" size="sm">Alergia: {{ al.substancia }}</UiBadge>
                <UiBadge v-if="!atual.p.resumoClinico.alergias.length" tone="neutral" size="sm">Sem alergias conhecidas</UiBadge>
              </div>
            </div>
            <UiBadge v-if="pulseiraConferida" tone="success"><Check :size="12" /> Pulseira conferida</UiBadge>
            <UiButton v-else size="sm" variant="secondary" @click="simular('pulseira')"><template #icon><ScanLine :size="14" /></template> Ler pulseira</UiButton>
          </section>

          <UiCard title="Doses aprazadas">
            <ul class="doses">
              <li v-for="m in atual.pendentes" :key="m.id" :class="{ 'is-open': emChecagem === m.id, 'is-late': m.status === 'atrasado' }">
                <div class="dose" @click="emChecagem === m.id ? fecharChecagem() : abrirChecagem(m)">
                  <span class="dose__hora mono-num"><Clock :size="13" /> {{ m.horarioPrevisto }}</span>
                  <span class="dose__med"><strong>{{ m.medicamento }}</strong><span>{{ m.dose }}<template v-if="viaDe(m)"> · {{ viaDe(m) }}</template></span></span>
                  <UiBadge v-if="ehAltaVigilancia(m.medicamento)" tone="critical" size="sm"><ShieldAlert :size="11" /> Alta vigilância</UiBadge>
                  <UiBadge :tone="m.status === 'atrasado' ? 'critical' : 'warning'" size="sm">{{ m.status === 'atrasado' ? 'Atrasada' : 'Pendente' }}</UiBadge>
                  <UiButton size="sm" :variant="emChecagem === m.id ? 'ghost' : 'secondary'">{{ emChecagem === m.id ? 'Fechar' : 'Checar' }}</UiButton>
                </div>

                <div v-if="emChecagem === m.id" class="check">
                  <p v-if="alergico" class="bloqueio"><CircleAlert :size="16" /> Paciente alérgico a este medicamento — administração bloqueada. Comunique o prescritor.</p>
                  <template v-else>
                    <ol class="certos">
                      <li v-for="c in certos" :key="c.nome" :class="{ ok: c.ok }">
                        <span class="certos__icon"><Check v-if="c.ok" :size="13" /></span>
                        <span><strong>{{ c.nome }}</strong><em>{{ c.detalhe }}</em></span>
                      </li>
                    </ol>
                    <div class="check__acoes">
                      <UiButton v-if="!medConferido" size="sm" variant="secondary" @click="simular('medicamento')"><template #icon><ScanLine :size="14" /></template> Ler medicamento</UiButton>
                      <label class="confirma"><input v-model="doseViaOk" type="checkbox" /> Confirmo dose <strong>{{ m.dose }}</strong> e via <strong>{{ viaDe(m) || '—' }}</strong></label>
                    </div>
                    <label v-if="atrasada" class="campo">Motivo do atraso<input v-model="justificativaAtraso" placeholder="Ex.: paciente em exame de imagem" /></label>
                    <label v-if="mav" class="campo is-mav">Dupla checagem — segundo profissional<input v-model="segundoProfissional" placeholder="Nome e COREN" /></label>
                  </template>

                  <div class="check__rodape">
                    <label class="nao"><input v-model="naoAdministrar" type="checkbox" /> Não administrado</label>
                    <select v-if="naoAdministrar" v-model="motivo" aria-label="Motivo da não administração">
                      <option>Recusa do paciente</option><option>Paciente em jejum</option><option>Paciente ausente do leito</option><option>Medicamento indisponível</option><option>Intercorrência clínica</option>
                    </select>
                    <UiButton :variant="naoAdministrar ? 'danger' : 'primary'" :disabled="!naoAdministrar && !podeAdministrar" @click="registrar">
                      {{ naoAdministrar ? 'Registrar não administração' : 'Administrar' }}
                    </UiButton>
                  </div>
                </div>
              </li>
            </ul>
            <UiEmptyState v-if="!atual.pendentes.length" title="Nenhuma dose pendente para este paciente" />
          </UiCard>

          <UiCard v-if="administradas.length" title="Registradas neste plantão">
            <ul class="feitas">
              <li v-for="m in administradas" :key="m.id">
                <UiBadge :tone="m.status === 'administrado' ? 'success' : 'critical'" size="sm">{{ m.status === 'administrado' ? 'Administrado' : 'Não administrado' }}</UiBadge>
                <span>{{ m.horarioPrevisto }} · {{ m.medicamento }} {{ m.dose }}</span>
                <span class="feitas__por">{{ m.responsavel }}<template v-if="m.observacao"> · {{ m.observacao }}</template></span>
              </li>
            </ul>
          </UiCard>
        </template>
      </div>
    </div>
  </div>
</template>

<style scoped>
.chk { display: flex; flex-direction: column; gap: var(--space-4); }
.chk__head { display: flex; justify-content: space-between; align-items: flex-end; gap: var(--space-4); flex-wrap: wrap; }
.eyebrow { font-family: var(--font-mono); font-size: 11.5px; text-transform: uppercase; color: var(--color-ink-faint); margin-bottom: 4px; }
h1 { font-size: 24px; }

.leitor { display: flex; align-items: center; gap: 8px; background: var(--color-surface, #fff); border: 1.5px solid var(--color-primary); border-radius: var(--radius-md); padding: 6px 6px 6px 12px; min-width: min(460px, 100%); color: var(--color-primary); box-shadow: 0 0 0 4px var(--color-primary-softer); }
.leitor input { flex: 1; border: none; outline: none; font-family: inherit; font-size: 14px; background: transparent; color: var(--color-ink); }
.leitor__sim { border: none; background: var(--color-primary-softer); color: var(--color-primary-dark); border-radius: 6px; padding: 6px 10px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; }

.aviso { display: flex; align-items: center; gap: 8px; padding: 10px 14px; border-radius: var(--radius-md); font-size: 13px; font-weight: 600; }
.aviso button { margin-left: auto; background: none; border: none; cursor: pointer; color: inherit; }
.aviso.is-ok { background: var(--color-success-soft); color: var(--color-success); }
.aviso.is-erro { background: var(--color-critical-soft); color: var(--color-critical); }

.chk__grid { display: grid; grid-template-columns: 320px 1fr; gap: var(--space-4); align-items: start; }
.chk__painel { display: flex; flex-direction: column; gap: var(--space-4); min-width: 0; }

.fila-item { width: 100%; display: flex; align-items: center; gap: 10px; padding: 10px; border: 1px solid transparent; border-radius: var(--radius-md); background: none; cursor: pointer; text-align: left; font-family: inherit; }
.fila-item:hover { background: var(--color-bg); }
.fila-item.is-on { border-color: var(--color-primary); background: var(--color-primary-softer); }
.fila-item__info { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.fila-item__info strong { font-size: 13.5px; color: var(--color-ink); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
.fila-item__info span { display: flex; align-items: center; gap: 4px; font-size: 12px; color: var(--color-ink-soft); }
.fila-item__seta { color: var(--color-ink-faint); }

.pac { display: flex; align-items: center; gap: 14px; padding: 14px 16px; background: var(--color-surface, #fff); border: 1px solid var(--color-border); border-radius: var(--radius-lg, 12px); flex-wrap: wrap; }
.pac__info { flex: 1; min-width: 200px; display: flex; flex-direction: column; gap: 2px; }
.pac__info > strong { font-size: 16px; }
.pac__info > span { font-size: 12.5px; color: var(--color-ink-soft); }
.pac__chips { display: flex; gap: 4px; flex-wrap: wrap; margin-top: 4px; }

.doses { display: flex; flex-direction: column; gap: 8px; }
.doses > li { border: 1px solid var(--color-border); border-radius: var(--radius-md); overflow: hidden; }
.doses > li.is-late { border-left: 3px solid var(--color-critical); }
.doses > li.is-open { border-color: var(--color-primary); }
.dose { display: flex; align-items: center; gap: 12px; padding: 10px 12px; cursor: pointer; flex-wrap: wrap; }
.dose__hora { display: flex; align-items: center; gap: 4px; font-size: 13px; color: var(--color-ink-soft); }
.dose__med { flex: 1; min-width: 160px; display: flex; flex-direction: column; }
.dose__med strong { font-size: 13.5px; }
.dose__med span { font-size: 12px; color: var(--color-ink-soft); }

.check { border-top: 1px solid var(--color-border); background: var(--color-bg); padding: 14px; display: flex; flex-direction: column; gap: 12px; }
.certos { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; }
.certos li { display: flex; gap: 8px; align-items: flex-start; padding: 8px 10px; background: var(--color-surface, #fff); border: 1px solid var(--color-border); border-radius: var(--radius-sm, 8px); }
.certos li.ok { border-color: var(--color-success); }
.certos__icon { width: 18px; height: 18px; border-radius: 50%; border: 1.5px solid var(--color-border-strong); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
.certos li.ok .certos__icon { background: var(--color-success); border-color: var(--color-success); color: #fff; }
.certos li span:last-child { display: flex; flex-direction: column; font-size: 12.5px; }
.certos em { font-style: normal; font-size: 11.5px; color: var(--color-ink-soft); }
.check__acoes { display: flex; gap: 12px; align-items: center; flex-wrap: wrap; }
.confirma, .nao { display: flex; gap: 6px; align-items: center; font-size: 13px; cursor: pointer; }
.campo { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: var(--color-ink-soft); font-weight: 600; }
.campo input, .check select { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 7px 10px; font-family: inherit; font-size: 13px; background: #fff; }
.campo.is-mav { color: var(--color-critical); }
.campo.is-mav input { border-color: var(--color-critical); }
.check__rodape { display: flex; justify-content: flex-end; align-items: center; gap: 10px; flex-wrap: wrap; border-top: 1px dashed var(--color-border); padding-top: 12px; }
.check__rodape .nao { margin-right: auto; color: var(--color-ink-soft); }
.bloqueio { display: flex; gap: 8px; align-items: center; color: var(--color-critical); font-weight: 700; font-size: 13px; }

.feitas li { display: flex; gap: 10px; align-items: center; padding: 6px 0; font-size: 13px; border-top: 1px solid var(--color-border); flex-wrap: wrap; }
.feitas li:first-child { border-top: none; }
.feitas__por { color: var(--color-ink-faint); font-size: 12px; }

@media (max-width: 1180px) {
  .chk__grid { grid-template-columns: 1fr; }
  .chk__fila :deep(.fila-item) { display: inline-flex; width: auto; }
}
</style>
