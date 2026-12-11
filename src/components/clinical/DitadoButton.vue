<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue'
import { Mic, MicOff } from 'lucide-vue-next'

// Ditado por voz via Web Speech API (Chrome/Edge). No protótipo a
// transcrição acontece no navegador; em produção seria um serviço de
// transcrição clínica no backend. Emite apenas trechos finalizados.
const emit = defineEmits<{ texto: [string] }>()

type Reconhecedor = {
  lang: string; continuous: boolean; interimResults: boolean
  start(): void; stop(): void
  onresult: ((e: { resultIndex: number; results: ArrayLike<{ isFinal: boolean; 0: { transcript: string } }> }) => void) | null
  onend: (() => void) | null
  onerror: ((e: { error: string }) => void) | null
}

const Ctor = (window as unknown as { SpeechRecognition?: new () => Reconhecedor; webkitSpeechRecognition?: new () => Reconhecedor })
const Reconhecimento = Ctor.SpeechRecognition ?? Ctor.webkitSpeechRecognition
const suportado = !!Reconhecimento
const gravando = ref(false)
const erro = ref('')
let rec: Reconhecedor | null = null

function alternar() {
  if (!Reconhecimento) return
  if (gravando.value) { rec?.stop(); return }
  erro.value = ''
  rec = new Reconhecimento()
  rec.lang = 'pt-BR'
  rec.continuous = true
  rec.interimResults = false
  rec.onresult = (e) => {
    for (let i = e.resultIndex; i < e.results.length; i++) {
      if (e.results[i].isFinal) emit('texto', `${e.results[i][0].transcript.trim()} `)
    }
  }
  rec.onerror = (e) => { erro.value = e.error === 'not-allowed' ? 'Microfone não autorizado.' : 'Falha no ditado.' }
  rec.onend = () => { gravando.value = false }
  rec.start()
  gravando.value = true
}

onBeforeUnmount(() => rec?.stop())
</script>

<template>
  <button
    type="button" class="ditado" :class="{ 'is-on': gravando }" :disabled="!suportado"
    :title="suportado ? 'Ditar por voz (pt-BR)' : 'Ditado indisponível neste navegador'"
    :aria-pressed="gravando" @click="alternar"
  >
    <component :is="gravando ? MicOff : Mic" :size="14" />
    {{ gravando ? 'Parar ditado' : 'Ditar' }}
    <span v-if="erro" class="ditado__erro">{{ erro }}</span>
  </button>
</template>

<style scoped>
.ditado { display: inline-flex; align-items: center; gap: 6px; background: var(--color-surface); border: 1px solid var(--color-border-strong); border-radius: var(--radius-sm); padding: 6px 10px; font-size: 12.5px; font-weight: 600; cursor: pointer; color: var(--color-ink-soft); font-family: inherit; min-height: 32px; }
.ditado:disabled { opacity: 0.5; cursor: not-allowed; }
.ditado.is-on { background: var(--color-critical-soft); border-color: var(--color-critical); color: var(--color-critical); animation: pulse 1.4s infinite; }
.ditado__erro { color: var(--color-critical); font-weight: 500; }
@keyframes pulse { 50% { box-shadow: 0 0 0 4px var(--color-critical-soft); } }
</style>
