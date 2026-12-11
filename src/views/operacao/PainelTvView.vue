<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { ChamadaPainel } from '@/types'
import { CANAL_PAINEL, operacaoService } from '@/services/operacaoService'

// Tela para TV da sala de espera: escuta o BroadcastChannel (mesma máquina)
// e o evento `storage` (outras abas). Em produção seria WebSocket/SSE.
const chamadas = ref<ChamadaPainel[]>(operacaoService.listarChamadas())
const piscando = ref(false)
let bc: BroadcastChannel | null = null

function nova() {
  chamadas.value = operacaoService.listarChamadas()
  piscando.value = true
  setTimeout(() => { piscando.value = false }, 2500)
  try {
    const c = chamadas.value[0]
    const u = new SpeechSynthesisUtterance(`Senha ${c.senha.split('').join(' ')}, ${c.nomeExibicao}, ${c.destino}`)
    u.lang = 'pt-BR'; speechSynthesis.speak(u)
  } catch { /* sem síntese de voz */ }
}
const onStorage = (e: StorageEvent) => { if (e.key === 'prontuario:chamadas') nova() }
onMounted(() => {
  try { bc = new BroadcastChannel(CANAL_PAINEL); bc.onmessage = nova } catch { /* sem suporte */ }
  window.addEventListener('storage', onStorage)
})
onUnmounted(() => { bc?.close(); window.removeEventListener('storage', onStorage) })
</script>

<template>
  <main class="tv">
    <section v-if="chamadas[0]" class="tv__atual" :class="{ 'is-pisca': piscando, [`is-${chamadas[0].prioridade}`]: true }">
      <span class="tv__senha">{{ chamadas[0].senha }}</span>
      <span class="tv__nome">{{ chamadas[0].nomeExibicao }}</span>
      <span class="tv__destino">{{ chamadas[0].destino }}</span>
    </section>
    <aside class="tv__hist">
      <h2>Últimas chamadas</h2>
      <ul><li v-for="c in chamadas.slice(1, 6)" :key="c.id"><strong>{{ c.senha }}</strong><span>{{ c.nomeExibicao }}</span><em>{{ c.destino }}</em></li></ul>
    </aside>
  </main>
</template>

<style scoped>
.tv { min-height: 100vh; background: #0B1B2B; color: #fff; display: grid; grid-template-columns: 2fr 1fr; font-family: inherit; }
.tv__atual { display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2vh; transition: background .3s; }
.tv__atual.is-pisca { background: #123A5C; }
.tv__atual.is-emergencia .tv__senha { color: #FF6B6B; }
.tv__atual.is-preferencial .tv__senha { color: #FFC857; }
.tv__senha { font-size: 16vh; font-weight: 800; letter-spacing: .05em; }
.tv__nome { font-size: 7vh; font-weight: 600; }
.tv__destino { font-size: 5vh; color: #8FD3FF; }
.tv__hist { background: #071321; padding: 4vh 3vw; }
.tv__hist h2 { font-size: 3vh; color: #8FA3B8; margin-bottom: 2vh; }
.tv__hist li { display: grid; grid-template-columns: auto 1fr; gap: 0 1.5vw; padding: 2vh 0; border-bottom: 1px solid #1E3247; font-size: 3vh; }
.tv__hist em { grid-column: 2; color: #8FA3B8; font-style: normal; font-size: 2.4vh; }
</style>
