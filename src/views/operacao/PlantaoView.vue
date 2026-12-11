<script setup lang="ts">
import { computed, ref } from 'vue'
import type { CategoriaPlantao } from '@/types'
import UiTabs from '@/components/ui/UiTabs.vue'
import PlantaoMedico from '@/components/plantao/PlantaoMedico.vue'
import PlantaoEnfermagem from '@/components/plantao/PlantaoEnfermagem.vue'
import { useAuthStore } from '@/stores/auth'

// Cada categoria tem sua própria passagem: médico vê I-PASS, enfermagem vê
// SBAR. Só o administrador alterna entre as duas (para demonstração/gestão).
const auth = useAuthStore()
const categoriaDoPerfil = computed<CategoriaPlantao | null>(() =>
  auth.usuario?.perfil === 'medico' ? 'medica'
    : auth.usuario?.perfil === 'enfermeiro' || auth.usuario?.perfil === 'tecnico_enfermagem' ? 'enfermagem' : null)
const escolhida = ref<CategoriaPlantao>('medica')
const categoria = computed(() => categoriaDoPerfil.value ?? escolhida.value)
</script>

<template>
  <div class="op">
    <header class="op__head">
      <h1>{{ categoria === 'medica' ? 'Passagem de plantão médico' : 'Passagem de plantão de enfermagem' }}</h1>
      <p v-if="categoria === 'medica'">Modelo I-PASS: gravidade, resumo, ações, contingência e síntese de quem recebe.</p>
      <p v-else>Modelo SBAR: situação, breve histórico, avaliação e recomendação do cuidado.</p>
    </header>
    <UiTabs v-if="!categoriaDoPerfil" v-model="escolhida" :tabs="[{ key: 'medica', label: 'Médica (I-PASS)' }, { key: 'enfermagem', label: 'Enfermagem (SBAR)' }]" />
    <PlantaoMedico v-if="categoria === 'medica'" />
    <PlantaoEnfermagem v-else />
  </div>
</template>

<style scoped src="./op.css"></style>
