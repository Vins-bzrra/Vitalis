<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { usePacienteStore } from '@/stores/paciente'
import { useAuthStore } from '@/stores/auth'
import { auditService } from '@/services/auditService'
import { calcularIdade, formatarData } from '@/utils/formatters'
import { gerarBundleFhir, baixarJson } from '@/utils/fhir'

// Cópia do prontuário (art. 88 CEM / pedido do paciente). Cada impressão é auditada.
const props = defineProps<{ id: string }>()
const store = usePacienteStore()
const auth = useAuthStore()
onMounted(async () => {
  await store.carregarPaciente(props.id)
  if (auth.usuario) auditService.registrar({ usuario: auth.usuario.nome, perfil: auth.usuario.perfil, acao: 'Gerou cópia impressa do prontuário', entidade: 'Paciente', entidadeId: props.id, tipo: 'exportacao', detalhes: 'Cópia integral para impressão/PDF.' })
})
const p = computed(() => store.pacienteAtual)
const a = computed(() => store.atendimentoAtual)
function imprimir() { window.print() }
function fhir() { if (p.value) baixarJson(`fhir-${p.value.id}.json`, gerarBundleFhir(p.value, a.value)) }
</script>

<template>
  <main v-if="p" class="imp">
    <div class="imp__acoes"><button @click="$router.back()">Voltar</button><button @click="fhir">Exportar FHIR R4</button><button class="prim" @click="imprimir">Imprimir / salvar PDF</button></div>
    <header>
      <h1>Prontuário do paciente</h1>
      <p><strong>{{ p.nome }}</strong><template v-if="p.nomeSocial"> ({{ p.nomeSocial }})</template> · {{ calcularIdade(p.dataNascimento) }} anos · nasc. {{ formatarData(p.dataNascimento) }}</p>
      <p>Prontuário {{ p.numeroProntuario }} · CNS {{ p.cartaoSus }} · CPF {{ p.cpf }}<template v-if="p.nomeMae"> · Mãe: {{ p.nomeMae }}</template></p>
      <p v-if="p.resumoClinico.alergias.length" class="alerta">ALERGIAS: {{ p.resumoClinico.alergias.map(x => `${x.substancia} (${x.gravidade})`).join(', ') }}</p>
    </header>
    <template v-if="a">
      <section><h2>Atendimento {{ a.numero }} — {{ a.setor }}</h2><p>{{ a.motivoEntrada }}. {{ a.historiaDoencaAtual }}</p></section>
      <section v-if="a.evolucoesMedicas.length"><h2>Evoluções médicas</h2>
        <article v-for="e in a.evolucoesMedicas" :key="e.id"><h3>{{ formatarData(e.data) }} {{ e.hora }} — {{ e.profissional }}</h3><p>{{ e.anamnese }}</p><p><em>Conduta:</em> {{ e.conduta }}</p>
          <p v-if="e.assinatura" class="ass">Assinado eletronicamente (simulação) · {{ e.assinatura.hash }}</p></article>
      </section>
      <section v-if="a.evolucoesEnfermagem.length"><h2>Evoluções de enfermagem</h2>
        <article v-for="e in a.evolucoesEnfermagem" :key="e.id"><h3>{{ formatarData(e.data) }} {{ e.hora }} — {{ e.profissional }}</h3><p>{{ e.texto }}</p></article>
      </section>
      <section v-if="a.prescricoes.length"><h2>Prescrições</h2>
        <article v-for="pr in a.prescricoes" :key="pr.id"><h3>{{ formatarData(pr.data) }} {{ pr.hora }} — {{ pr.profissional }} ({{ pr.status }})</h3>
          <ol><li v-for="i in pr.itens" :key="i.id">{{ i.medicamento }} {{ i.dose }} — {{ i.via }} — {{ i.frequencia }}</li></ol></article>
      </section>
      <section v-if="a.exames.length"><h2>Exames</h2><ul><li v-for="e in a.exames" :key="e.id">{{ e.nome }} — {{ e.status }}<template v-if="e.laudo">: {{ e.laudo }}</template></li></ul></section>
    </template>
    <footer>Documento gerado em 25/09/2026 por {{ auth.usuario?.nome }}. Cópia controlada — uso restrito (LGPD, art. 11).</footer>
  </main>
</template>

<style scoped>
.imp { max-width: 820px; margin: 0 auto; padding: 32px; background: #fff; color: #111; font-size: 13px; line-height: 1.5; }
.imp h1 { font-size: 20px; } .imp h2 { font-size: 15px; margin: 18px 0 6px; border-bottom: 1px solid #ccc; } .imp h3 { font-size: 13px; margin-top: 8px; }
.alerta { color: #B00020; font-weight: 700; } .ass { color: #555; font-size: 11px; }
.imp__acoes { display: flex; gap: 8px; justify-content: flex-end; margin-bottom: 16px; }
.imp__acoes button { border: 1px solid #ccc; background: #fff; border-radius: 6px; padding: 6px 12px; cursor: pointer; font-family: inherit; }
.imp__acoes .prim { background: var(--color-primary); color: #fff; border-color: transparent; }
footer { margin-top: 24px; font-size: 11px; color: #666; border-top: 1px solid #ccc; padding-top: 8px; }
@media print { .imp__acoes { display: none; } .imp { padding: 0; } }
</style>
