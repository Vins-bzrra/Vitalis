<script setup lang="ts">
import { ref } from 'vue'
import { ShieldCheck, PenLine, MessageSquarePlus, Lock } from 'lucide-vue-next'
import type { Adendo, AssinaturaSimulada } from '@/types'
import UiButton from '@/components/ui/UiButton.vue'
import { assinarSimulado } from '@/utils/apoioDecisao'
import { formatarDataHora } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'
import { auditService } from '@/services/auditService'

// Assinatura SIMULADA + adendos. Após assinado, o registro fica travado
// (CFM 1.821/2007): correções entram apenas como adendo datado e autorado.
const props = defineProps<{
  registro: { id: string; assinatura?: AssinaturaSimulada; adendos?: Adendo[] }
  conteudo: string
  pacienteId?: string
  podeAssinar?: boolean
}>()

const auth = useAuthStore()
const escrevendo = ref(false)
const texto = ref('')

async function assinar() {
  props.registro.assinatura = assinarSimulado(props.conteudo, auth.usuario?.nome ?? '—', auth.usuario?.registro)
  if (auth.usuario) {
    await auditService.registrar({
      usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: 'Assinou registro (simulação)',
      entidade: 'Paciente', entidadeId: props.pacienteId ?? props.registro.id, detalhes: `Registro ${props.registro.id} assinado — hash ${props.registro.assinatura.hash}.`,
    })
  }
}

async function adicionarAdendo() {
  if (!texto.value.trim()) return
  props.registro.adendos ??= []
  props.registro.adendos.push({
    id: `adn-${Math.random().toString(36).slice(2, 8)}`, autor: auth.usuario?.nome ?? '—',
    em: new Date('2026-09-25T12:00:00').toISOString(), texto: texto.value.trim(),
  })
  if (auth.usuario) {
    await auditService.registrar({
      usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: 'Adicionou adendo',
      entidade: 'Paciente', entidadeId: props.pacienteId ?? props.registro.id, detalhes: `Adendo ao registro ${props.registro.id}.`,
    })
  }
  texto.value = ''
  escrevendo.value = false
}
</script>

<template>
  <div class="sig">
    <div v-if="registro.adendos?.length" class="sig__adendos">
      <div v-for="a in registro.adendos" :key="a.id" class="sig__adendo">
        <span class="sig__adendo-head">Adendo · {{ a.autor }} · {{ formatarDataHora(a.em) }}</span>
        <p>{{ a.texto }}</p>
      </div>
    </div>

    <div class="sig__bar">
      <span v-if="registro.assinatura" class="sig__ok" :title="`Hash ${registro.assinatura.hash} — assinatura simulada, sem certificado ICP-Brasil`">
        <ShieldCheck :size="13" /> Assinado por {{ registro.assinatura.por }}<template v-if="registro.assinatura.registro"> ({{ registro.assinatura.registro }})</template>
        · {{ formatarDataHora(registro.assinatura.em) }} · <span class="mono-num">{{ registro.assinatura.hash }}</span>
        <Lock :size="12" />
      </span>
      <span v-else class="sig__pend">Não assinado — editável</span>
      <div class="sig__actions">
        <UiButton v-if="!registro.assinatura && podeAssinar !== false" size="sm" variant="secondary" @click="assinar">
          <template #icon><PenLine :size="13" /></template> Assinar (simulado)
        </UiButton>
        <UiButton v-if="registro.assinatura" size="sm" variant="ghost" @click="escrevendo = !escrevendo">
          <template #icon><MessageSquarePlus :size="13" /></template> Adendo
        </UiButton>
      </div>
    </div>

    <div v-if="escrevendo" class="sig__novo">
      <textarea v-model="texto" rows="2" placeholder="O registro assinado não pode ser alterado. Descreva a correção ou complemento." />
      <UiButton size="sm" :disabled="!texto.trim()" @click="adicionarAdendo">Registrar adendo</UiButton>
    </div>
  </div>
</template>

<style scoped>
.sig { margin-top: var(--space-3); display: flex; flex-direction: column; gap: 8px; }
.sig__bar { display: flex; align-items: center; justify-content: space-between; gap: 8px; flex-wrap: wrap; border-top: 1px dashed var(--color-border); padding-top: 8px; }
.sig__ok { display: inline-flex; align-items: center; gap: 5px; flex-wrap: wrap; font-size: 11.5px; color: var(--color-success); font-weight: 600; }
.sig__pend { font-size: 11.5px; color: var(--color-warning); font-weight: 600; }
.sig__actions { display: flex; gap: 6px; }
.sig__adendos { display: flex; flex-direction: column; gap: 6px; }
.sig__adendo { border-left: 3px solid var(--color-info); background: var(--color-info-soft); padding: 6px 10px; border-radius: 0 6px 6px 0; }
.sig__adendo-head { font-size: 11px; font-weight: 700; color: var(--color-info); }
.sig__adendo p { font-size: 12.5px; white-space: pre-wrap; }
.sig__novo { display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
.sig__novo textarea { width: 100%; border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm); padding: 8px 10px; font-family: inherit; font-size: 13px; }
</style>
