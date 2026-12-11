<script setup lang="ts">
import { computed, ref } from 'vue'
import { ChevronDown, Sparkles, Eye, MessageCircle, FileSearch } from 'lucide-vue-next'
import type { DefinicaoEscala } from '@/config/escalasEnfermagem'
import { FONTE_META } from '@/config/escalasEnfermagem'
import type { Sugestao } from '@/utils/sugestaoEscalas'
import UiBadge from '@/components/ui/UiBadge.vue'

const props = defineProps<{
  definicao: DefinicaoEscala
  sugestoes?: Record<string, Sugestao>
  anterior?: Record<string, number>
}>()
const respostas = defineModel<Record<string, number>>({ required: true })

const aberto = ref<string | null>(props.definicao.itens.find((i) => respostas.value[i.chave] === undefined)?.chave ?? null)
const ICONE = { observacao: Eye, entrevista: MessageCircle, prontuario: FileSearch }
const respondidos = computed(() => props.definicao.itens.filter((i) => respostas.value[i.chave] !== undefined).length)
const pendentesSugeridos = computed(() => props.definicao.itens.filter((i) => respostas.value[i.chave] === undefined && props.sugestoes?.[i.chave]))

function escolher(chave: string, valor: number) {
  respostas.value = { ...respostas.value, [chave]: valor }
  // avança para o próximo item ainda não avaliado
  const idx = props.definicao.itens.findIndex((i) => i.chave === chave)
  aberto.value = props.definicao.itens.slice(idx + 1).find((i) => respostas.value[i.chave] === undefined)?.chave ?? null
}
function aceitarSugestoes() {
  const novo = { ...respostas.value }
  pendentesSugeridos.value.forEach((i) => { novo[i.chave] = props.sugestoes![i.chave].valor })
  respostas.value = novo
  aberto.value = props.definicao.itens.find((i) => novo[i.chave] === undefined)?.chave ?? null
}
const tituloDe = (chave: string, valor?: number) => props.definicao.itens.find((i) => i.chave === chave)?.opcoes.find((o) => o.valor === valor)?.titulo
</script>

<template>
  <div class="esc">
    <div class="esc__barra">
      <span class="esc__prog"><span :style="{ width: `${(respondidos / definicao.itens.length) * 100}%` }" /></span>
      <span class="esc__cont">{{ respondidos }}/{{ definicao.itens.length }} itens avaliados</span>
      <button v-if="pendentesSugeridos.length" type="button" class="esc__aceitar" @click="aceitarSugestoes">
        <Sparkles :size="13" /> Aceitar {{ pendentesSugeridos.length }} sugestão(ões) do prontuário
      </button>
    </div>

    <ol class="esc__itens">
      <li v-for="item in definicao.itens" :key="item.chave" :class="{ 'is-open': aberto === item.chave, 'is-done': respostas[item.chave] !== undefined }">
        <button type="button" class="item__head" :aria-expanded="aberto === item.chave" @click="aberto = aberto === item.chave ? null : item.chave">
          <span class="item__nome">{{ item.nome }}</span>
          <span class="item__fonte"><component :is="ICONE[item.fonte]" :size="12" /> {{ FONTE_META[item.fonte] }}</span>
          <span v-if="respostas[item.chave] !== undefined" class="item__resp">{{ tituloDe(item.chave, respostas[item.chave]) }}</span>
          <span v-else-if="sugestoes?.[item.chave]" class="item__resp is-sug"><Sparkles :size="11" /> sugerido: {{ tituloDe(item.chave, sugestoes[item.chave].valor) }}</span>
          <span v-else class="item__resp is-vazio">Não avaliado</span>
          <span class="item__pts mono-num">{{ respostas[item.chave] ?? '–' }}</span>
          <ChevronDown :size="15" class="item__chev" />
        </button>
        <div v-if="aberto === item.chave" class="item__corpo">
          <p v-if="sugestoes?.[item.chave]" class="item__motivo"><Sparkles :size="12" /> Sugestão baseada em: {{ sugestoes[item.chave].motivo }}. Confirme avaliando o paciente.</p>
          <div class="opcoes" role="radiogroup" :aria-label="item.nome">
            <button v-for="o in item.opcoes" :key="o.valor" type="button" role="radio" :aria-checked="respostas[item.chave] === o.valor" class="opcao"
              :class="{ 'is-sel': respostas[item.chave] === o.valor, 'is-sug': sugestoes?.[item.chave]?.valor === o.valor }" @click="escolher(item.chave, o.valor)">
              <span class="opcao__pts mono-num">{{ o.valor }}</span>
              <span class="opcao__txt"><strong>{{ o.titulo }}</strong><span v-if="o.descricao">{{ o.descricao }}</span></span>
              <UiBadge v-if="sugestoes?.[item.chave]?.valor === o.valor" tone="info" size="sm">Sugerido</UiBadge>
              <UiBadge v-if="anterior?.[item.chave] === o.valor" tone="neutral" size="sm">Avaliação anterior</UiBadge>
            </button>
          </div>
        </div>
      </li>
    </ol>
  </div>
</template>

<style scoped>
.esc { display: flex; flex-direction: column; gap: 10px; }
.esc__barra { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.esc__prog { flex: 1; min-width: 120px; height: 6px; background: var(--color-bg); border-radius: 100px; overflow: hidden; }
.esc__prog span { display: block; height: 100%; background: var(--color-primary); transition: width .2s; }
.esc__cont { font-size: 12px; color: var(--color-ink-soft); }
.esc__aceitar { display: inline-flex; align-items: center; gap: 5px; border: 1px solid var(--color-info); background: var(--color-info-soft); color: var(--color-info); border-radius: 100px; padding: 4px 10px; font-size: 12px; font-weight: 600; cursor: pointer; font-family: inherit; }

.esc__itens { display: flex; flex-direction: column; border: 1px solid var(--color-border); border-radius: var(--radius-md); overflow: hidden; }
.esc__itens > li + li { border-top: 1px solid var(--color-border); }
.item__head { width: 100%; display: grid; grid-template-columns: minmax(150px, 1.1fr) auto minmax(140px, 1.6fr) 28px 16px; align-items: center; gap: 10px; padding: 10px 12px; background: none; border: none; cursor: pointer; text-align: left; font-family: inherit; }
.item__head:hover { background: var(--color-bg); }
.item__nome { font-size: 13.5px; font-weight: 600; color: var(--color-ink); }
.item__fonte { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; color: var(--color-ink-faint); white-space: nowrap; }
.item__resp { font-size: 12.5px; color: var(--color-ink); }
.item__resp.is-sug { display: inline-flex; align-items: center; gap: 4px; color: var(--color-info); }
.item__resp.is-vazio { color: var(--color-warning); font-weight: 600; }
.item__pts { text-align: right; font-weight: 700; color: var(--color-primary-dark); }
.item__chev { color: var(--color-ink-faint); transition: transform .15s; }
li.is-open .item__chev { transform: rotate(180deg); }
li.is-open { background: var(--color-primary-softer); }
.item__corpo { padding: 0 12px 12px; display: flex; flex-direction: column; gap: 8px; }
.item__motivo { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--color-info); }
.opcoes { display: flex; flex-direction: column; gap: 6px; }
.opcao { display: flex; align-items: flex-start; gap: 10px; padding: 9px 12px; background: var(--color-surface, #fff); border: 1px solid var(--color-border); border-radius: var(--radius-sm, 8px); cursor: pointer; text-align: left; font-family: inherit; }
.opcao:hover { border-color: var(--color-primary); }
.opcao.is-sug { border-style: dashed; border-color: var(--color-info); }
.opcao.is-sel { border: 1.5px solid var(--color-primary); background: var(--color-primary-soft); }
.opcao__pts { width: 26px; height: 26px; border-radius: 50%; background: var(--color-bg); display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: 700; flex-shrink: 0; }
.opcao.is-sel .opcao__pts { background: var(--color-primary); color: #fff; }
.opcao__txt { flex: 1; display: flex; flex-direction: column; gap: 2px; }
.opcao__txt strong { font-size: 13px; color: var(--color-ink); }
.opcao__txt span { font-size: 12px; color: var(--color-ink-soft); line-height: 1.4; }
@media (max-width: 720px) {
  .item__head { grid-template-columns: 1fr 28px 16px; }
  .item__fonte, .item__resp { grid-column: 1; }
}
</style>
