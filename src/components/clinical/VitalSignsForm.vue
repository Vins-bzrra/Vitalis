<script setup lang="ts">
import { computed } from 'vue'
import FormField from '@/components/form/FormField.vue'
import EscoreDeterioracao from '@/components/clinical/EscoreDeterioracao.vue'
import type { SinaisVitais } from '@/types'
import { calcularIMC, calcularPAM, totalGlasgow } from '@/utils/escoresClinicos'

type VitaisForm = Omit<SinaisVitais, 'id' | 'data' | 'hora'>

const vitais = defineModel<VitaisForm>({ required: true })
const props = withDefaults(defineProps<{ idadeAnos?: number }>(), { idadeAnos: 30 })

const imc = computed(() => calcularIMC(vitais.value.peso, vitais.value.altura))
const pam = computed(() => calcularPAM(vitais.value.pressaoArterial))
const gcs = computed(() => totalGlasgow(vitais.value.glasgow))

const usarGlasgow = computed({
  get: () => !!vitais.value.glasgow,
  set: (v: boolean) => { vitais.value.glasgow = v ? { ocular: 4, verbal: 5, motora: 6 } : undefined },
})

const OCULAR = [[4, 'Espontânea'], [3, 'Ao som'], [2, 'À pressão'], [1, 'Ausente']] as const
const VERBAL = [[5, 'Orientado'], [4, 'Confuso'], [3, 'Palavras'], [2, 'Sons'], [1, 'Ausente']] as const
const MOTORA = [[6, 'Obedece'], [5, 'Localiza'], [4, 'Flexão normal'], [3, 'Flexão anormal'], [2, 'Extensão'], [1, 'Ausente']] as const

const niveisConsciencia = ['Alerta', 'Sonolento', 'Confuso', 'Torporoso', 'Inconsciente']
const FACES = ['😀', '🙂', '😐', '🙁', '😣', '😭']
</script>

<template>
  <div class="vitals-form">
    <FormField label="Pressão arterial" hint="mmHg — ex.: 120/80">
      <input v-model="vitais.pressaoArterial" type="text" placeholder="120/80" inputmode="numeric" />
    </FormField>
    <FormField label="PAM (calculada)" hint="(PAS + 2×PAD) / 3">
      <input :value="pam ? `${pam} mmHg` : '—'" type="text" disabled />
    </FormField>
    <FormField label="Frequência cardíaca" hint="bpm">
      <input v-model.number="vitais.frequenciaCardiaca" type="number" min="0" placeholder="82" inputmode="numeric" />
    </FormField>
    <FormField label="Frequência respiratória" hint="irpm">
      <input v-model.number="vitais.frequenciaRespiratoria" type="number" min="0" placeholder="18" inputmode="numeric" />
    </FormField>
    <FormField label="Saturação de O₂" hint="%">
      <input v-model.number="vitais.saturacao" type="number" min="0" max="100" placeholder="98" inputmode="numeric" />
    </FormField>
    <FormField label="Suporte de O₂ na aferição">
      <select v-model="vitais.suporteO2">
        <option :value="undefined">Ar ambiente</option>
        <option value="cateter">Cateter nasal</option>
        <option value="mascara">Máscara</option>
        <option value="vni">VNI</option>
        <option value="iot">IOT / VM</option>
      </select>
    </FormField>
    <FormField v-if="vitais.suporteO2 && vitais.suporteO2 !== 'ar_ambiente'" label="Fluxo de O₂" hint="L/min">
      <input v-model.number="vitais.fluxoO2" type="number" min="0" step="0.5" inputmode="decimal" />
    </FormField>
    <FormField label="Temperatura" hint="°C">
      <input v-model.number="vitais.temperatura" type="number" step="0.1" placeholder="36,7" inputmode="decimal" />
    </FormField>
    <FormField label="Glicemia capilar" hint="mg/dL (opcional)">
      <input v-model.number="vitais.glicemia" type="number" min="0" inputmode="numeric" />
    </FormField>
    <FormField v-if="vitais.glicemia" label="Momento da glicemia">
      <select v-model="vitais.momentoGlicemia">
        <option :value="undefined">Não informado</option>
        <option value="jejum">Jejum</option>
        <option value="pos_prandial">Pós-prandial</option>
        <option value="aleatoria">Aleatória</option>
      </select>
    </FormField>
    <FormField label="Peso" :hint="props.idadeAnos < 12 ? 'kg — obrigatório para cálculo de dose' : 'kg (opcional)'">
      <input v-model.number="vitais.peso" type="number" step="0.1" inputmode="decimal" />
    </FormField>
    <FormField label="Altura" hint="m (opcional)">
      <input v-model.number="vitais.altura" type="number" step="0.01" inputmode="decimal" />
    </FormField>
    <FormField label="IMC calculado" hint="kg/m²">
      <input :value="imc ?? '—'" type="text" disabled />
    </FormField>
    <FormField v-if="props.idadeAnos < 2" label="Perímetro cefálico" hint="cm">
      <input v-model.number="vitais.perimetroCefalico" type="number" step="0.1" inputmode="decimal" />
    </FormField>

    <FormField label="Nível de consciência">
      <select v-model="vitais.nivelConsciencia">
        <option v-for="n in niveisConsciencia" :key="n" :value="n">{{ n }}</option>
      </select>
    </FormField>
    <FormField label="AVPU">
      <select v-model="vitais.avpu">
        <option :value="undefined">Não avaliado</option>
        <option value="A">A — Alerta</option>
        <option value="V">V — Responde à voz</option>
        <option value="P">P — Responde à dor</option>
        <option value="U">U — Não responsivo</option>
      </select>
    </FormField>

    <div class="vitals-form__glasgow">
      <label class="vitals-form__toggle"><input v-model="usarGlasgow" type="checkbox" /> Avaliar Escala de Coma de Glasgow</label>
      <div v-if="vitais.glasgow" class="vitals-form__gcs">
        <FormField label="Abertura ocular (AO)">
          <select v-model.number="vitais.glasgow.ocular"><option v-for="[v, l] in OCULAR" :key="v" :value="v">{{ v }} — {{ l }}</option></select>
        </FormField>
        <FormField label="Resposta verbal (RV)">
          <select v-model.number="vitais.glasgow.verbal"><option v-for="[v, l] in VERBAL" :key="v" :value="v">{{ v }} — {{ l }}</option></select>
        </FormField>
        <FormField label="Resposta motora (RM)">
          <select v-model.number="vitais.glasgow.motora"><option v-for="[v, l] in MOTORA" :key="v" :value="v">{{ v }} — {{ l }}</option></select>
        </FormField>
        <div class="vitals-form__gcs-total" :class="{ 'is-grave': (gcs ?? 15) <= 8 }">
          Glasgow <strong class="mono-num">{{ gcs }}</strong>/15
          <span v-if="(gcs ?? 15) <= 8">— considerar via aérea definitiva</span>
        </div>
      </div>
    </div>

    <div class="vitals-form__pain">
      <div class="vitals-form__pain-head">
        <span class="vitals-form__pain-label">Escala de dor: <strong class="mono-num">{{ vitais.dor }}/10</strong></span>
        <select v-model="vitais.escalaDor" aria-label="Tipo de escala de dor">
          <option :value="undefined">Numérica (EVN)</option>
          <option value="faces">Faces (Wong-Baker)</option>
          <option value="flacc">FLACC (pediatria/não verbal)</option>
        </select>
      </div>
      <div v-if="vitais.escalaDor === 'faces'" class="vitals-form__faces">
        <button v-for="(f, i) in FACES" :key="i" type="button" :class="{ 'is-sel': vitais.dor === i * 2 }" :aria-label="`Dor ${i * 2}`" @click="vitais.dor = i * 2">{{ f }}<small>{{ i * 2 }}</small></button>
      </div>
      <input v-else v-model.number="vitais.dor" type="range" min="0" max="10" aria-label="Escala de dor de 0 a 10" />
      <p v-if="vitais.escalaDor === 'flacc'" class="vitals-form__hint">FLACC: face, pernas, atividade, choro e consolabilidade (0–2 cada). Registre a soma.</p>
    </div>

    <div class="vitals-form__score">
      <EscoreDeterioracao :vitais="vitais" :idade-anos="props.idadeAnos" />
    </div>
  </div>
</template>

<style scoped>
.vitals-form { display: grid; grid-template-columns: repeat(3, 1fr); gap: var(--space-4); }
.vitals-form__pain, .vitals-form__glasgow, .vitals-form__score { grid-column: 1 / -1; display: flex; flex-direction: column; gap: 8px; }
.vitals-form__pain-head { display: flex; justify-content: space-between; align-items: center; gap: 8px; flex-wrap: wrap; }
.vitals-form__pain-head select { border: 1px solid var(--color-border-strong); border-radius: 6px; padding: 5px 8px; font-family: inherit; font-size: 12.5px; }
.vitals-form__pain-label { font-size: 12.5px; font-weight: 600; color: var(--color-ink-soft); }
.vitals-form__pain input[type="range"] { width: 100%; min-height: 32px; }
.vitals-form__faces { display: flex; gap: 6px; flex-wrap: wrap; }
.vitals-form__faces button { font-size: 24px; background: var(--color-bg); border: 2px solid transparent; border-radius: 10px; padding: 4px 10px; cursor: pointer; display: flex; flex-direction: column; align-items: center; }
.vitals-form__faces button small { font-size: 10px; color: var(--color-ink-soft); }
.vitals-form__faces button.is-sel { border-color: var(--color-primary); background: var(--color-primary-soft); }
.vitals-form__hint { font-size: 11.5px; color: var(--color-ink-faint); }
.vitals-form__toggle { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; color: var(--color-ink-soft); }
.vitals-form__gcs { display: grid; grid-template-columns: repeat(4, 1fr); gap: var(--space-3); align-items: end; }
.vitals-form__gcs-total { font-size: 13px; padding: 10px 12px; border-radius: var(--radius-sm); background: var(--color-bg); min-height: 44px; display: flex; align-items: center; gap: 6px; flex-wrap: wrap; }
.vitals-form__gcs-total.is-grave { background: var(--color-critical-soft); color: var(--color-critical); font-weight: 600; }

@media (max-width: 900px) {
  .vitals-form { grid-template-columns: repeat(2, 1fr); }
  .vitals-form__gcs { grid-template-columns: repeat(2, 1fr); }
}
@media (max-width: 560px) {
  .vitals-form, .vitals-form__gcs { grid-template-columns: 1fr; }
}
</style>
