<script setup lang="ts">
import { computed, reactive, ref } from 'vue'
import { Plus, Trash2, ShieldAlert, AlertTriangle, Info, PenLine } from 'lucide-vue-next'
import type { Atendimento, CategoriaItemPrescricao, ItemPrescricao, Paciente, Prescricao } from '@/types'
import UiButton from '@/components/ui/UiButton.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import FormField from '@/components/form/FormField.vue'
import {
  verificarPrescricao, SEVERIDADE_META, ehAltaVigilancia, ehAntimicrobiano, vezesPorDia, assinarSimulado,
} from '@/utils/apoioDecisao'
import { calcularIdade } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'
import { auditService } from '@/services/auditService'

const props = defineProps<{ paciente: Paciente; atendimento: Atendimento; base?: Prescricao | null }>()
const emit = defineEmits<{ salvo: [Prescricao]; cancelar: [] }>()
const auth = useAuthStore()

const CATEGORIAS: { key: CategoriaItemPrescricao; label: string }[] = [
  { key: 'medicamento', label: 'Medicamento' },
  { key: 'dieta', label: 'Dieta' },
  { key: 'cuidado', label: 'Cuidado de enfermagem' },
  { key: 'oxigenio', label: 'Oxigenoterapia' },
  { key: 'hemoderivado', label: 'Hemoderivado' },
  { key: 'procedimento', label: 'Procedimento' },
]
const VIAS = ['Oral', 'Endovenosa', 'Intramuscular', 'Subcutânea', 'Sublingual', 'Inalatória', 'Retal', 'Tópica', 'Sonda enteral', '—']
const SUGESTOES = ['Ceftriaxona 1g', 'Amoxicilina 500mg', 'Azitromicina 500mg', 'Dipirona 1g', 'Paracetamol 750mg', 'Ibuprofeno 600mg', 'Morfina 10mg', 'Tramadol 100mg', 'Diazepam 10mg', 'Heparina 5000UI', 'Enoxaparina 40mg', 'Insulina Regular', 'Omeprazol 40mg', 'Cloreto de potássio 19,1%', 'Espironolactona 25mg', 'Ciprofloxacino 400mg']

const idade = calcularIdade(props.paciente.dataNascimento)
const pesoKg = computed(() => [...props.atendimento.triagens].reverse().find((t) => t.vitais.peso)?.vitais.peso)

let seq = 0
function novoItem(categoria: CategoriaItemPrescricao = 'medicamento'): ItemPrescricao {
  return {
    id: `pi-n${Date.now().toString(36)}${seq++}`, categoria, medicamento: '', dose: '', unidadeDose: '', via: categoria === 'medicamento' ? 'Oral' : '—',
    frequencia: '', horarios: [], duracao: '', urgencia: 'rotina',
  }
}

// "Renovar" copia os itens da prescrição anterior para a nova (validade 24h).
const itens = reactive<ItemPrescricao[]>(
  props.base ? props.base.itens.map((i) => ({ ...i, id: `pi-r${Date.now().toString(36)}${seq++}`, horarios: [...i.horarios], duplaChecagem: undefined })) : [novoItem()],
)
const inicioAprazamento = ref('08:00')
const justificativas = reactive<Record<string, string>>({})
const erro = ref('')
const salvando = ref(false)

/** Aprazamento automático a partir da frequência e do primeiro horário. */
function aprazar(item: ItemPrescricao) {
  if (item.seNecessario) { item.horarios = ['S/N']; return }
  const vezes = vezesPorDia(item.frequencia)
  if (!vezes) return
  const [h, m] = inicioAprazamento.value.split(':').map(Number)
  const intervalo = 24 / vezes
  item.horarios = Array.from({ length: vezes }, (_, i) => {
    const hora = (h + Math.round(i * intervalo)) % 24
    return `${String(hora).padStart(2, '0')}:${String(m).padStart(2, '0')}`
  })
}

function aoMudarMedicamento(item: ItemPrescricao) {
  item.altaVigilancia = ehAltaVigilancia(item.medicamento)
  item.antimicrobiano = ehAntimicrobiano(item.medicamento)
}

function definirHorarios(item: ItemPrescricao, texto: string) {
  item.horarios = texto.split(',').map((x) => x.trim()).filter(Boolean)
}

const alertas = computed(() => verificarPrescricao(itens, { paciente: props.paciente, idadeAnos: idade, pesoKg: pesoKg.value }))
const bloqueantes = computed(() => alertas.value.filter((a) => a.severidade === 'bloqueante'))
const gravesSemJustificativa = computed(() => alertas.value.filter((a) => a.severidade === 'grave' && !justificativas[a.id]?.trim()))
const antimicrobianosSemJustificativa = computed(() => itens.filter((i) => i.antimicrobiano && !i.justificativaAntimicrobiano?.trim()))

const podeSalvar = computed(() =>
  itens.some((i) => i.medicamento.trim()) && bloqueantes.value.length === 0 && gravesSemJustificativa.value.length === 0 && antimicrobianosSemJustificativa.value.length === 0,
)

function alertasDoItem(id: string) {
  return alertas.value.filter((a) => a.itemIds.includes(id))
}

async function salvar() {
  erro.value = ''
  const validos = itens.filter((i) => i.medicamento.trim())
  for (const i of validos) {
    if (!i.frequencia.trim()) { erro.value = `Informe a frequência de "${i.medicamento}".`; return }
    if (!i.horarios.length) aprazar(i)
  }
  if (!podeSalvar.value) return
  salvando.value = true
  const agora = new Date('2026-09-25T12:00:00')
  const conteudo = validos.map((i) => `${i.medicamento}|${i.dose}|${i.via}|${i.frequencia}`).join(';')
  const prescricao: Prescricao = {
    id: `presc-${Math.random().toString(36).slice(2, 8)}`,
    data: agora.toISOString().slice(0, 10), hora: agora.toTimeString().slice(0, 5),
    profissional: auth.usuario?.nome ?? '—', status: 'ativa', itens: validos,
    validaAte: new Date(agora.getTime() + 24 * 3600_000).toISOString(),
    assinatura: assinarSimulado(conteudo, auth.usuario?.nome ?? '—', auth.usuario?.registro),
    alertasIgnorados: alertas.value.filter((a) => justificativas[a.id]?.trim()).map((a) => ({ alerta: a.mensagem, justificativa: justificativas[a.id] })),
  }
  // A prescrição renovada passa a "concluída"; a nova assume a validade de 24h.
  if (props.base) props.base.status = 'concluida'
  props.atendimento.prescricoes.unshift(prescricao)
  // Gera os horários de administração para a enfermagem (checagem).
  for (const item of validos.filter((i) => (i.categoria ?? 'medicamento') === 'medicamento' && !i.seNecessario)) {
    for (const h of item.horarios) {
      props.atendimento.administracoes.push({
        id: `adm-${Math.random().toString(36).slice(2, 8)}`, prescricaoItemId: item.id,
        medicamento: `${item.medicamento} ${item.dose}`.trim(), dose: `${item.dose} ${item.via}`.trim(), horarioPrevisto: h, status: 'pendente',
      })
    }
  }
  props.atendimento.timeline.push({
    id: `tl-${Math.random().toString(36).slice(2, 8)}`, tipo: 'prescricao', data: prescricao.data, hora: prescricao.hora,
    profissional: prescricao.profissional, setor: props.atendimento.setor,
    descricao: `${props.base ? 'Renovação de' : 'Nova'} prescrição com ${validos.length} item(ns), assinada (simulação).`,
  })
  if (auth.usuario) {
    await auditService.registrar({
      usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: props.base ? 'Renovou prescrição' : 'Prescreveu',
      entidade: 'Paciente', entidadeId: props.paciente.id,
      detalhes: `Prescrição ${prescricao.id} (${validos.length} itens). Alertas justificados: ${prescricao.alertasIgnorados?.length ?? 0}.`,
    })
  }
  salvando.value = false
  emit('salvo', prescricao)
}
</script>

<template>
  <div class="pf">
    <div class="pf__ctx">
      <span>Idade <strong>{{ idade }} anos</strong></span>
      <span>Peso <strong>{{ pesoKg ? `${pesoKg} kg` : 'não registrado' }}</strong></span>
      <UiBadge v-if="paciente.gestante" tone="info" size="sm">Gestante</UiBadge>
      <UiBadge v-for="a in paciente.resumoClinico.alergias" :key="a.id" :tone="a.gravidade === 'grave' ? 'critical' : 'warning'" size="sm">Alergia: {{ a.substancia }}</UiBadge>
      <label class="pf__inicio">Aprazar a partir de <input v-model="inicioAprazamento" type="time" /></label>
    </div>

    <div v-for="(item, idx) in itens" :key="item.id" class="pf__item" :class="{ 'has-block': alertasDoItem(item.id).some((a) => a.severidade === 'bloqueante') }">
      <div class="pf__item-head">
        <span class="pf__num mono-num">{{ idx + 1 }}</span>
        <select v-model="item.categoria" class="pf__cat" aria-label="Categoria do item">
          <option v-for="c in CATEGORIAS" :key="c.key" :value="c.key">{{ c.label }}</option>
        </select>
        <UiBadge v-if="item.altaVigilancia" tone="critical" size="sm">Alta vigilância</UiBadge>
        <UiBadge v-if="item.antimicrobiano" tone="warning" size="sm">Antimicrobiano</UiBadge>
        <button class="pf__remove" aria-label="Remover item" @click="itens.splice(idx, 1)"><Trash2 :size="15" /></button>
      </div>

      <div class="pf__grid">
        <FormField :label="!item.categoria || item.categoria === 'medicamento' ? 'Medicamento' : 'Descrição'" :span="2">
          <input v-model="item.medicamento" type="text" list="lista-medicamentos" placeholder="Ex.: Ceftriaxona 1g" @change="aoMudarMedicamento(item)" />
        </FormField>
        <FormField label="Dose">
          <input v-model="item.dose" type="text" placeholder="Ex.: 1g" />
        </FormField>
        <FormField label="Via">
          <select v-model="item.via"><option v-for="v in VIAS" :key="v">{{ v }}</option></select>
        </FormField>
        <FormField label="Frequência" hint="8/8h, 12/12h, 3x/dia...">
          <input v-model="item.frequencia" type="text" placeholder="8/8h" @change="aprazar(item)" />
        </FormField>
        <FormField label="Duração">
          <input v-model="item.duracao" type="text" placeholder="7 dias" />
        </FormField>
        <template v-if="item.via === 'Endovenosa'">
          <FormField label="Diluição">
            <input v-model="item.diluicao" type="text" placeholder="SF 0,9% 100 mL" />
          </FormField>
          <FormField label="Tempo de infusão">
            <input v-model="item.tempoInfusao" type="text" placeholder="30 min" />
          </FormField>
        </template>
        <FormField label="Urgência">
          <select v-model="item.urgencia">
            <option value="rotina">Rotina</option>
            <option value="agora">Agora (dose de ataque)</option>
            <option value="urgente">Urgente</option>
          </select>
        </FormField>
        <FormField label="Horários (aprazamento)">
          <input :value="item.horarios.join(', ')" type="text" class="mono-num" @change="(e) => definirHorarios(item, (e.target as HTMLInputElement).value)" />
        </FormField>
        <label class="pf__check"><input v-model="item.seNecessario" type="checkbox" @change="aprazar(item)" /> Se necessário (S/N)</label>
        <template v-if="item.seNecessario">
          <FormField label="Critério de uso">
            <input v-model="item.criterioSeNecessario" type="text" placeholder="Tax ≥ 37,8 °C ou dor ≥ 4" />
          </FormField>
          <FormField label="Dose máxima diária">
            <input v-model="item.doseMaximaDiaria" type="text" placeholder="3 g" />
          </FormField>
        </template>
        <FormField v-if="item.antimicrobiano" label="Justificativa (CCIH)" :span="2" required>
          <input v-model="item.justificativaAntimicrobiano" type="text" placeholder="Indicação, foco infeccioso, cultura..." />
        </FormField>
        <FormField label="Observações" :span="2">
          <input v-model="item.observacoes" type="text" />
        </FormField>
      </div>

      <ul v-if="alertasDoItem(item.id).length" class="pf__alertas">
        <li v-for="a in alertasDoItem(item.id)" :key="a.id" :class="`is-${a.severidade}`">
          <ShieldAlert v-if="a.severidade === 'bloqueante'" :size="15" />
          <AlertTriangle v-else-if="a.severidade !== 'informativo'" :size="15" />
          <Info v-else :size="15" />
          <div>
            <p><strong>{{ SEVERIDADE_META[a.severidade].label }}:</strong> {{ a.mensagem }}</p>
            <input v-if="a.severidade === 'grave'" v-model="justificativas[a.id]" type="text" placeholder="Justificativa para manter a prescrição (obrigatória)" />
          </div>
        </li>
      </ul>
    </div>

    <datalist id="lista-medicamentos">
      <option v-for="m in SUGESTOES" :key="m" :value="m" />
    </datalist>

    <div class="pf__add">
      <UiButton size="sm" variant="secondary" @click="itens.push(novoItem())"><template #icon><Plus :size="14" /></template> Medicamento</UiButton>
      <UiButton size="sm" variant="ghost" @click="itens.push(novoItem('dieta'))">+ Dieta</UiButton>
      <UiButton size="sm" variant="ghost" @click="itens.push(novoItem('cuidado'))">+ Cuidado</UiButton>
      <UiButton size="sm" variant="ghost" @click="itens.push(novoItem('oxigenio'))">+ O₂</UiButton>
      <UiButton size="sm" variant="ghost" @click="itens.push(novoItem('hemoderivado'))">+ Hemoderivado</UiButton>
    </div>

    <div class="pf__resumo">
      <p v-if="bloqueantes.length" class="is-block"><ShieldAlert :size="15" /> {{ bloqueantes.length }} alerta(s) bloqueante(s) — remova ou troque o item para continuar.</p>
      <p v-else-if="gravesSemJustificativa.length" class="is-warn"><AlertTriangle :size="15" /> Justifique {{ gravesSemJustificativa.length }} alerta(s) grave(s).</p>
      <p v-else-if="antimicrobianosSemJustificativa.length" class="is-warn"><AlertTriangle :size="15" /> Informe a justificativa dos antimicrobianos.</p>
      <p v-else class="is-ok">Prescrição válida por 24h. Será assinada como {{ auth.usuario?.nome }} (assinatura simulada — sem certificado ICP-Brasil).</p>
      <p v-if="erro" class="is-block">{{ erro }}</p>
    </div>

    <div class="pf__actions">
      <UiButton variant="ghost" @click="emit('cancelar')">Cancelar</UiButton>
      <UiButton :disabled="!podeSalvar || salvando" @click="salvar"><template #icon><PenLine :size="15" /></template> {{ salvando ? 'Assinando...' : 'Assinar e prescrever' }}</UiButton>
    </div>
  </div>
</template>

<style scoped>
.pf { display: flex; flex-direction: column; gap: var(--space-3); }
.pf__ctx { display: flex; flex-wrap: wrap; gap: 8px 14px; align-items: center; font-size: 12.5px; color: var(--color-ink-soft); padding: 10px 12px; background: var(--color-bg); border-radius: var(--radius-md); }
.pf__ctx strong { color: var(--color-ink); }
.pf__inicio { margin-left: auto; display: flex; align-items: center; gap: 6px; }
.pf__inicio input { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 4px 6px; font-family: inherit; }

.pf__item { border: 1px solid var(--color-border); border-radius: var(--radius-md); padding: var(--space-3); display: flex; flex-direction: column; gap: var(--space-3); }
.pf__item.has-block { border-color: var(--color-critical); background: #FFF8F9; }
.pf__item-head { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }
.pf__num { width: 24px; height: 24px; border-radius: 50%; background: var(--color-primary-soft); color: var(--color-primary-dark); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; }
.pf__cat { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 5px 8px; font-size: 12.5px; font-family: inherit; }
.pf__remove { margin-left: auto; background: none; border: none; cursor: pointer; color: var(--color-ink-faint); padding: 6px; border-radius: 6px; }
.pf__remove:hover { color: var(--color-critical); background: var(--color-critical-soft); }
.pf__grid { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-3); }
.pf__check { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; color: var(--color-ink-soft); align-self: end; min-height: 44px; }

.pf__alertas { display: flex; flex-direction: column; gap: 6px; }
.pf__alertas li { display: flex; gap: 8px; padding: 8px 10px; border-radius: var(--radius-sm); font-size: 12.5px; }
.pf__alertas li div { flex: 1; display: flex; flex-direction: column; gap: 6px; }
.pf__alertas li input { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 6px 8px; font-family: inherit; font-size: 12.5px; }
.pf__alertas .is-bloqueante, .pf__alertas .is-grave { background: var(--color-critical-soft); color: var(--color-critical); }
.pf__alertas .is-moderado { background: var(--color-warning-soft); color: var(--color-warning); }
.pf__alertas .is-informativo { background: var(--color-info-soft); color: var(--color-info); }
.pf__alertas p { color: var(--color-ink); }

.pf__add { display: flex; flex-wrap: wrap; gap: 6px; }
.pf__resumo p { display: flex; align-items: center; gap: 6px; font-size: 12.5px; font-weight: 600; }
.pf__resumo .is-block { color: var(--color-critical); }
.pf__resumo .is-warn { color: var(--color-warning); }
.pf__resumo .is-ok { color: var(--color-success); }
.pf__actions { display: flex; justify-content: flex-end; gap: 8px; }

@media (max-width: 900px) { .pf__grid { grid-template-columns: repeat(2, 1fr); } }
@media (max-width: 560px) { .pf__grid { grid-template-columns: 1fr; } .pf__inicio { margin-left: 0; } }
</style>
