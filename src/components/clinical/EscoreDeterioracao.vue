<script setup lang="ts">
import { computed, ref } from 'vue'
import { Activity, ChevronDown } from 'lucide-vue-next'
import type { SinaisVitais } from '@/types'
import { calcularMEWS, escorePrincipal, NIVEL_ALERTA_META } from '@/utils/escoresClinicos'

// Exibe o escore de deterioração adequado à idade (NEWS2 adulto / PEWS
// pediátrico) e o MEWS como referência. Recalcula ao vivo enquanto os
// sinais vitais são digitados.
const props = defineProps<{ vitais: Partial<SinaisVitais>; idadeAnos: number; compact?: boolean }>()

const principal = computed(() => escorePrincipal(props.vitais, props.idadeAnos))
const mews = computed(() => (props.idadeAnos >= 16 ? calcularMEWS(props.vitais) : null))
const aberto = ref(false)
</script>

<template>
  <div v-if="principal" class="escore" :class="`is-${principal.nivel}`">
    <button class="escore__head" type="button" :aria-expanded="aberto" @click="aberto = !aberto">
      <Activity :size="16" />
      <span class="escore__nome">{{ principal.nome }}</span>
      <strong class="escore__total mono-num">{{ principal.total }}</strong>
      <span class="escore__nivel">{{ NIVEL_ALERTA_META[principal.nivel].label }}</span>
      <span v-if="mews && !compact" class="escore__mews">MEWS {{ mews.total }}</span>
      <ChevronDown v-if="!compact" :size="15" class="escore__chev" :class="{ 'is-open': aberto }" />
    </button>
    <p v-if="!compact" class="escore__rec">{{ principal.recomendacao }}</p>
    <ul v-if="aberto && !compact" class="escore__comps">
      <li v-for="c in principal.componentes" :key="c.parametro" :class="{ 'is-pts': c.pontos > 0 }">
        <span>{{ c.parametro }}</span><strong class="mono-num">{{ c.pontos }}</strong>
      </li>
    </ul>
  </div>
  <p v-else-if="!compact" class="escore-vazio">Preencha PA, FC, FR, SpO₂ e temperatura para calcular o escore de deterioração.</p>
</template>

<style scoped>
.escore { border-radius: var(--radius-md); padding: 10px 12px; border: 1px solid; }
.escore.is-baixo { background: var(--color-success-soft); border-color: #BFE3CD; color: var(--color-success); }
.escore.is-medio { background: var(--color-warning-soft); border-color: #EBCB94; color: var(--color-warning); }
.escore.is-alto { background: var(--color-critical-soft); border-color: #EDB3BB; color: var(--color-critical); }
.escore__head { display: flex; align-items: center; gap: 8px; width: 100%; background: none; border: none; cursor: pointer; color: inherit; font-family: inherit; padding: 0; text-align: left; }
.escore__nome { font-size: 12px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.04em; }
.escore__total { font-size: 20px; }
.escore__nivel { font-size: 12.5px; font-weight: 600; }
.escore__nivel { margin-right: auto; }
.escore__mews { font-size: 11.5px; opacity: 0.8; }
.escore__chev { transition: transform 0.15s; }
.escore__chev.is-open { transform: rotate(180deg); }
.escore__rec { font-size: 12px; color: var(--color-ink); margin-top: 4px; }
.escore__comps { margin-top: 8px; display: grid; grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); gap: 4px 12px; }
.escore__comps li { display: flex; justify-content: space-between; font-size: 12px; color: var(--color-ink-soft); }
.escore__comps li.is-pts { color: var(--color-ink); font-weight: 600; }
.escore-vazio { font-size: 12px; color: var(--color-ink-faint); }
</style>
