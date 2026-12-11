<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import type { ItemPassagemPlantao, PassagemPlantao } from '@/types'
import UiCard from '@/components/ui/UiCard.vue'
import UiBadge from '@/components/ui/UiBadge.vue'
import UiButton from '@/components/ui/UiButton.vue'
import { operacaoService } from '@/services/operacaoService'
import { ATENDIMENTOS, PACIENTES } from '@/mock/pacientes'
import { HOJE } from '@/mock/operacao'
import { escorePrincipal } from '@/utils/escoresClinicos'
import { calcularIdade } from '@/utils/formatters'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
const plantoes = ref<PassagemPlantao[]>([])
const msg = ref('')
onMounted(async () => { plantoes.value = await operacaoService.listarPlantoes() })
const nome = (id: string) => PACIENTES.find((p) => p.id === id)?.nome ?? id

// Rascunho SBAR pré-preenchido com dados do prontuário dos internados.
const internados = computed(() => ATENDIMENTOS.filter((a) => a.internacao?.status === 'ativa'))
const itens = ref<ItemPassagemPlantao[]>(internados.value.map((a) => {
  const p = PACIENTES.find((x) => x.id === a.pacienteId)!
  const v = a.triagens.at(-1)?.vitais
  const esc = v ? escorePrincipal(v, calcularIdade(p.dataNascimento)) : null
  return {
    pacienteId: p.id,
    situacao: `${p.leitoAtual ?? ''} — ${a.internacao!.motivo}`,
    breveHistorico: [a.internacao!.cidPrincipal, ...p.resumoClinico.comorbidades.map((c) => c.nome)].filter(Boolean).join('; '),
    avaliacao: esc ? `${esc.nome} ${esc.total} (${esc.nivel}). Dispositivos: ${(a.dispositivos ?? []).filter((d) => !d.removidoEm).map((d) => d.tipo).join(', ') || 'nenhum'}` : '',
    recomendacao: '',
  }
}))
const turno = ref<'M' | 'T' | 'N'>('T')

async function entregar() {
  await operacaoService.registrarPlantao({ setor: 'Clínica Médica', turno: turno.value, data: HOJE, entreguePor: auth.usuario?.nome ?? '—', itens: itens.value.map((i) => ({ ...i })) })
  plantoes.value = await operacaoService.listarPlantoes()
  msg.value = 'Passagem de plantão registrada — aguardando aceite do plantão seguinte.'
}
async function receber(p: PassagemPlantao) {
  await operacaoService.receberPlantao(p.id, auth.usuario?.nome ?? '—')
}
</script>

<template>
  <div class="op">
    <header class="op__head"><h1>Passagem de plantão (SBAR)</h1><p>Situação, Breve histórico, Avaliação e Recomendação — pré-preenchido com escore, CID e dispositivos.</p></header>
    <UiCard title="Entregar plantão">
      <template #actions><select v-model="turno" class="inp" aria-label="Turno"><option value="M">Manhã</option><option value="T">Tarde</option><option value="N">Noite</option></select></template>
      <div v-for="i in itens" :key="i.pacienteId" class="sbar">
        <strong>{{ nome(i.pacienteId) }}</strong>
        <label>S<input v-model="i.situacao" class="inp" /></label>
        <label>B<input v-model="i.breveHistorico" class="inp" /></label>
        <label>A<input v-model="i.avaliacao" class="inp" /></label>
        <label>R<input v-model="i.recomendacao" class="inp" placeholder="Pendências, exames a checar, cuidados..." /></label>
      </div>
      <p v-if="!itens.length" class="muted">Nenhum paciente internado.</p>
      <div class="form" style="justify-content: flex-end"><span class="ok">{{ msg }}</span><UiButton @click="entregar">Registrar passagem</UiButton></div>
    </UiCard>
    <UiCard title="Histórico">
      <div v-for="p in plantoes" :key="p.id" class="hist">
        <div><strong>{{ p.setor }}</strong> · turno {{ p.turno }} · {{ p.data.split('-').reverse().join('/') }} · entregue por {{ p.entreguePor }} · {{ p.itens.length }} paciente(s)</div>
        <UiBadge v-if="p.recebidoPor" tone="success" size="sm">Recebido por {{ p.recebidoPor }}</UiBadge>
        <UiButton v-else size="sm" variant="secondary" @click="receber(p)">Aceitar plantão</UiButton>
      </div>
    </UiCard>
  </div>
</template>

<style scoped src="./op.css"></style>
<style scoped>
.sbar { display: grid; grid-template-columns: 1fr; gap: 6px; padding: 12px 0; border-top: 1px solid var(--color-border); }
.sbar label { display: grid; grid-template-columns: 22px 1fr; align-items: center; font-weight: 700; color: var(--color-primary); }
.hist { display: flex; justify-content: space-between; align-items: center; gap: 8px; padding: 8px 0; border-top: 1px solid var(--color-border); font-size: 13px; flex-wrap: wrap; }
</style>
