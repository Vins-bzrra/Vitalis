<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { Atendimento, ItemPassagemPlantao, Paciente, PassagemPlantao } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { operacaoService } from '@/services/operacaoService'
import { ATENDIMENTOS, PACIENTES } from '@/mock/pacientes'
import { HOJE } from '@/mock/operacao'
import { classificarBraden, classificarMorse, escorePrincipal } from '@/utils/escoresClinicos'
import { ehAltaVigilancia } from '@/utils/apoioDecisao'
import { calcularIdade } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'

// Passagem de enfermagem SBAR: foco no cuidado — riscos (queda, LPP),
// dispositivos, curativos, balanço, medicações do turno e pendências.
const auth = useAuthStore()
const plantoes = ref<PassagemPlantao[]>([])
const msg = ref('')
const erro = ref('')
async function carregar() { plantoes.value = [...await operacaoService.listarPlantoes('enfermagem')] }
onMounted(carregar)

const ATIVOS = ['internado', 'em_observacao', 'em_atendimento', 'aguardando_atendimento']
const pacientes = computed(() => ATENDIMENTOS.filter((a) => ATIVOS.includes(a.status))
  .map((a) => ({ a, p: PACIENTES.find((x) => x.id === a.pacienteId)! })).filter((x) => x.p))
const nome = (id: string) => PACIENTES.find((p) => p.id === id)?.nome ?? id
const AGORA = new Date(`${HOJE}T12:00:00`).getTime()

/** Contexto de cuidado — o que importa para quem assume a assistência direta. */
function contexto(p: Paciente, a: Atendimento) {
  const ultEnf = a.evolucoesEnfermagem.find((e) => e.escalasEstruturadas) ?? null
  const esc = ultEnf?.escalasEstruturadas
  const bal = a.evolucoesEnfermagem.find((e) => e.balanco)?.balanco
  const saldo = bal ? bal.entradas.reduce((s, x) => s + x.ml, 0) - bal.saidas.reduce((s, x) => s + x.ml, 0) : null
  const v = a.triagens.at(-1)?.vitais
  return {
    braden: esc?.braden, morse: esc?.morse,
    dispositivos: (a.dispositivos ?? []).filter((d) => !d.removidoEm).map((d) => `${d.tipo} ${d.local} D${Math.floor((AGORA - new Date(d.inseridoEm).getTime()) / 86_400_000)}`),
    lesoes: (a.lesoes ?? []).map((l) => `${l.local}${l.estagio ? ` ${l.estagio}` : ''} — troca ${l.trocaEm.slice(5).split('-').reverse().join('/')}`),
    saldo,
    medicacoes: a.administracoes.filter((m) => m.status === 'pendente' || m.status === 'atrasado')
      .map((m) => ({ texto: `${m.horarioPrevisto} ${m.medicamento}`, atrasada: m.status === 'atrasado', mav: ehAltaVigilancia(m.medicamento) })),
    pendencias: a.anotacoes.filter((n) => n.tipo === 'pendencia' && !n.resolvida).map((n) => n.texto),
    isolamento: p.isolamento,
    alergias: p.resumoClinico.alergias.map((x) => x.substancia),
    escore: v ? escorePrincipal(v, calcularIdade(p.dataNascimento)) : null,
    v,
  }
}

function rascunho(p: Paciente, a: Atendimento): ItemPassagemPlantao {
  const c = contexto(p, a)
  const riscos = [
    c.braden !== undefined ? `Braden ${c.braden} (${classificarBraden(c.braden).label})` : '',
    c.morse !== undefined ? `Morse ${c.morse} (${classificarMorse(c.morse).label})` : '',
  ].filter(Boolean).join(', ')
  return {
    pacienteId: p.id,
    situacao: `${p.leitoAtual ?? a.setor}. ${c.v ? `PA ${c.v.pressaoArterial}, FC ${c.v.frequenciaCardiaca}, SpO2 ${c.v.saturacao}%` : ''}${c.escore ? ` · ${c.escore.nome} ${c.escore.total}` : ''}`,
    breveHistorico: `${a.internacao?.motivo ?? a.motivoEntrada}.${c.alergias.length ? ` Alergias: ${c.alergias.join(', ')}.` : ''}${c.isolamento ? ` Isolamento: ${c.isolamento}.` : ''}`,
    avaliacao: [riscos, c.dispositivos.length ? `Dispositivos: ${c.dispositivos.join(', ')}` : '', c.lesoes.length ? `Lesões: ${c.lesoes.join('; ')}` : '', c.saldo !== null ? `Balanço ${c.saldo > 0 ? '+' : ''}${c.saldo} mL` : ''].filter(Boolean).join('. '),
    recomendacao: [...c.medicacoes.filter((m) => m.atrasada).map((m) => `Medicação atrasada: ${m.texto}`), ...c.pendencias].join('; '),
  }
}

const itens = ref<ItemPassagemPlantao[]>(pacientes.value.map(({ p, a }) => rascunho(p, a)))
const ctx = (id: string) => { const x = pacientes.value.find((y) => y.p.id === id); return x ? contexto(x.p, x.a) : null }
const turno = ref<'M' | 'T' | 'N'>('T')

async function entregar() {
  await operacaoService.registrarPlantao({ categoria: 'enfermagem', setor: 'Clínica Médica / UTI', turno: turno.value, data: HOJE, entreguePor: auth.usuario?.nome ?? '—', itens: itens.value.map((i) => ({ ...i })) })
  await carregar()
  msg.value = 'Passagem de enfermagem registrada — aguardando aceite do plantão seguinte.'
}
async function receber(p: PassagemPlantao) {
  erro.value = ''
  try { await operacaoService.receberPlantao(p.id, auth.usuario?.nome ?? '—', 'enfermagem'); await carregar() }
  catch (e) { erro.value = (e as Error).message }
}
</script>

<template>
  <div class="op">
    <UiCard title="Entregar plantão de enfermagem (SBAR)" subtitle="Pré-preenchido com sinais vitais, riscos (Braden/Morse), dispositivos, curativos, balanço e medicações do turno.">
      <template #actions><select v-model="turno" class="inp" aria-label="Turno"><option value="M">Manhã</option><option value="T">Tarde</option><option value="N">Noite</option></select></template>
      <article v-for="i in itens" :key="i.pacienteId" class="sbar">
        <header>
          <strong>{{ nome(i.pacienteId) }}</strong>
          <UiBadge v-if="ctx(i.pacienteId)?.isolamento" tone="warning" size="sm">Isolamento</UiBadge>
          <UiBadge v-if="ctx(i.pacienteId)?.morse !== undefined && ctx(i.pacienteId)!.morse! >= 45" tone="warning" size="sm">Risco de queda</UiBadge>
          <UiBadge v-if="ctx(i.pacienteId)?.braden !== undefined && ctx(i.pacienteId)!.braden! <= 14" tone="warning" size="sm">Risco de LPP</UiBadge>
        </header>
        <div v-if="ctx(i.pacienteId)?.medicacoes.length" class="meds">
          <span>Medicações do turno:</span>
          <UiBadge v-for="m in ctx(i.pacienteId)!.medicacoes" :key="m.texto" :tone="m.atrasada ? 'critical' : m.mav ? 'warning' : 'neutral'" size="sm">{{ m.texto }}<template v-if="m.mav"> · MAV</template></UiBadge>
        </div>
        <label><b>S</b><input v-model="i.situacao" class="inp" aria-label="Situação" /></label>
        <label><b>B</b><input v-model="i.breveHistorico" class="inp" aria-label="Breve histórico" /></label>
        <label><b>A</b><textarea v-model="i.avaliacao" rows="2" class="inp" aria-label="Avaliação" /></label>
        <label><b>R</b><textarea v-model="i.recomendacao" rows="2" class="inp" placeholder="Cuidados a manter, curativos, coletas, pendências..." aria-label="Recomendação" /></label>
      </article>
      <p v-if="!itens.length" class="muted">Nenhum paciente ativo.</p>
      <div class="form" style="justify-content: flex-end"><span class="ok">{{ msg }}</span><UiButton @click="entregar">Registrar passagem de enfermagem</UiButton></div>
    </UiCard>
    <UiCard title="Histórico de passagens de enfermagem">
      <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
      <div v-for="p in plantoes" :key="p.id" class="hist">
        <div><strong>Turno {{ p.turno }}</strong> · {{ p.data.split('-').reverse().join('/') }} · entregue por {{ p.entreguePor }} · {{ p.itens.length }} paciente(s)</div>
        <UiBadge v-if="p.recebidoPor" tone="success" size="sm">Recebido por {{ p.recebidoPor }}</UiBadge>
        <UiButton v-else size="sm" variant="secondary" @click="receber(p)">Aceitar plantão</UiButton>
      </div>
    </UiCard>
  </div>
</template>

<style scoped src="@/views/operacao/op.css"></style>
<style scoped>
.sbar { border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: 12px; margin-bottom: 10px; display: flex; flex-direction: column; gap: 6px; }
.sbar header { display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
.sbar label { display: grid; grid-template-columns: 22px 1fr; align-items: start; }
.sbar b { color: var(--color-teal, var(--color-primary)); padding-top: 6px; }
.sbar .inp { width: 100%; }
.meds { display: flex; gap: 4px; flex-wrap: wrap; align-items: center; font-size: 12px; color: var(--color-ink-soft); }
.hist { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 0; border-top: 1px solid var(--color-border); font-size: 13px; flex-wrap: wrap; }
</style>
