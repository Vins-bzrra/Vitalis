<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { ScanLine, CheckCircle2, XCircle } from 'lucide-vue-next'
import type { AdministracaoMedicamento } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { ATENDIMENTOS, PACIENTES } from '@/mock/pacientes'
import { ehAltaVigilancia } from '@/utils/apoioDecisao'
import { useAuthStore } from '@/stores/auth'
import { auditService } from '@/services/auditService'

// Simula o leitor de código de barras: o "bipe" da pulseira deve trazer o
// número do prontuário, e o do medicamento o nome do item prescrito.
const auth = useAuthStore()
const codigoPulseira = ref('')
const codigoMedicamento = ref('')
const selecionada = ref<AdministracaoMedicamento | null>(null)
const erro = ref('')
const ok = ref('')

const paciente = computed(() => PACIENTES.find((p) => [p.numeroProntuario, p.codigoPaciente, p.id].includes(codigoPulseira.value.trim())))
const atendimento = computed(() => ATENDIMENTOS.find((a) => a.pacienteId === paciente.value?.id))
const pendentes = computed(() => (atendimento.value?.administracoes ?? []).filter((a) => a.status === 'pendente' || a.status === 'atrasado'))
const medicamentoConfere = computed(() => !!selecionada.value && codigoMedicamento.value.trim().length > 2 &&
  selecionada.value.medicamento.toLowerCase().includes(codigoMedicamento.value.trim().toLowerCase()))
const certos = reactive({ hora: false, dose: false, via: false })
const alergico = computed(() => !!selecionada.value && !!paciente.value?.resumoClinico.alergias.some((al) =>
  selecionada.value!.medicamento.toLowerCase().includes(al.substancia.toLowerCase())))

function simularBipePulseira() { codigoPulseira.value = PACIENTES[0].numeroProntuario }
function simularBipeMedicamento() { if (selecionada.value) codigoMedicamento.value = selecionada.value.medicamento.split(' ')[0] }

async function administrar() {
  erro.value = ''; ok.value = ''
  const s = selecionada.value
  if (!s || !paciente.value) return
  if (!medicamentoConfere.value) { erro.value = 'Medicamento bipado não confere com o item prescrito.'; return }
  if (alergico.value) { erro.value = 'BLOQUEADO: paciente alérgico a este medicamento.'; return }
  if (!certos.hora || !certos.dose || !certos.via) { erro.value = 'Confirme os 5 certos antes de administrar.'; return }
  s.status = 'administrado'; s.horarioReal = '12:00'; s.responsavel = auth.usuario?.nome
  s.checagemBeiraLeito = { pulseira: true, medicamento: true, em: new Date().toISOString() }
  if (auth.usuario) await auditService.registrar({ usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: 'Checagem beira-leito', entidade: 'Paciente', entidadeId: paciente.value.id, detalhes: `${s.medicamento} ${s.dose}` })
  ok.value = `${s.medicamento} administrado e checado à beira-leito.`
  selecionada.value = null; codigoMedicamento.value = ''; certos.hora = certos.dose = certos.via = false
}
</script>

<template>
  <div class="op">
    <header class="op__head"><h1>Checagem beira-leito</h1><p>Bipe a pulseira e o medicamento — os 5 certos: paciente, medicamento, dose, via e hora.</p></header>
    <UiCard title="1. Pulseira do paciente">
      <div class="form">
        <label>Código da pulseira (nº prontuário)<input v-model="codigoPulseira" class="inp" autofocus /></label>
        <UiButton variant="secondary" @click="simularBipePulseira"><template #icon><ScanLine :size="14" /></template> Simular leitura</UiButton>
      </div>
      <p v-if="paciente" class="ok"><CheckCircle2 :size="14" /> {{ paciente.nome }} — {{ paciente.leitoAtual ?? 'sem leito' }}
        <UiBadge v-for="a in paciente.resumoClinico.alergias" :key="a.id" tone="critical" size="sm">Alergia: {{ a.substancia }}</UiBadge></p>
      <p v-else-if="codigoPulseira" class="erro"><XCircle :size="14" /> Pulseira não reconhecida.</p>
    </UiCard>
    <UiCard v-if="paciente" title="2. Medicamento aprazado">
      <ul class="lista">
        <li v-for="a in pendentes" :key="a.id" :class="{ sel: selecionada?.id === a.id }" @click="selecionada = a">
          <span class="mono-num">{{ a.horarioPrevisto }}</span><strong>{{ a.medicamento }}</strong><span>{{ a.dose }}</span>
          <UiBadge v-if="ehAltaVigilancia(a.medicamento)" tone="critical" size="sm">MAV</UiBadge>
          <UiBadge :tone="a.status === 'atrasado' ? 'warning' : 'neutral'" size="sm">{{ a.status }}</UiBadge>
        </li>
      </ul>
      <p v-if="!pendentes.length" class="muted">Nenhuma administração pendente.</p>
    </UiCard>
    <UiCard v-if="selecionada" title="3. Bipar medicamento e confirmar">
      <div class="form">
        <label>Código do medicamento<input v-model="codigoMedicamento" class="inp" /></label>
        <UiButton variant="secondary" @click="simularBipeMedicamento"><template #icon><ScanLine :size="14" /></template> Simular leitura</UiButton>
        <UiBadge :tone="medicamentoConfere ? 'success' : 'neutral'">{{ medicamentoConfere ? 'Medicamento confere' : 'Aguardando leitura' }}</UiBadge>
      </div>
      <div class="certos">
        <span>✔ Paciente certo</span><span>{{ medicamentoConfere ? '✔' : '○' }} Medicamento certo</span>
        <label><input v-model="certos.dose" type="checkbox" /> Dose certa ({{ selecionada.dose }})</label>
        <label><input v-model="certos.via" type="checkbox" /> Via certa</label>
        <label><input v-model="certos.hora" type="checkbox" /> Hora certa ({{ selecionada.horarioPrevisto }})</label>
      </div>
      <p v-if="alergico" class="erro">Paciente alérgico — administração bloqueada.</p>
      <div class="form" style="justify-content: flex-end"><UiButton @click="administrar">Confirmar administração</UiButton></div>
    </UiCard>
    <p v-if="erro" class="erro" role="alert">{{ erro }}</p>
    <p v-if="ok" class="ok" role="status">{{ ok }}</p>
  </div>
</template>

<style scoped src="./op.css"></style>
<style scoped>
.lista li { display: flex; gap: 12px; align-items: center; padding: 10px; border: 1px solid var(--color-border); border-radius: var(--radius-md); margin-bottom: 6px; cursor: pointer; font-size: 13px; }
.lista li.sel { border-color: var(--color-primary); background: var(--color-primary-softer); }
.certos { display: flex; flex-wrap: wrap; gap: 16px; margin: 12px 0; font-size: 13px; }
.ok, .erro { display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
</style>
