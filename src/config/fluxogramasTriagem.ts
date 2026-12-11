import type { NivelRisco } from '@/types'

// ===========================================================================
// Fluxogramas institucionais de classificação de risco.
// Inspirados no Acolhimento com Classificação de Risco (ACCR) do Ministério
// da Saúde — NÃO reproduzem o Protocolo de Manchester (licenciado pelo GBCR).
// Cada discriminador sugere um nível; a decisão final é do enfermeiro.
// ===========================================================================

export interface Discriminador {
  texto: string
  nivel: NivelRisco
}

export interface Fluxograma {
  id: string
  nome: string
  obstetrico?: boolean
  discriminadores: Discriminador[]
}

const GERAIS: Discriminador[] = [
  { texto: 'Via aérea comprometida / respiração inadequada', nivel: 1 },
  { texto: 'Choque (hipotensão, má perfusão)', nivel: 1 },
  { texto: 'Não responsivo (AVPU = U) ou convulsão em curso', nivel: 1 },
]

export const FLUXOGRAMAS: Fluxograma[] = [
  {
    id: 'dor-toracica', nome: 'Dor torácica',
    discriminadores: [...GERAIS,
      { texto: 'Dor precordial típica há menos de 12h', nivel: 2 },
      { texto: 'Dor com sudorese, náusea ou irradiação', nivel: 2 },
      { texto: 'Pulso anormal (FC < 50 ou > 120)', nivel: 2 },
      { texto: 'Dor pleurítica moderada', nivel: 3 },
      { texto: 'Dor torácica leve, recente, sem outros sinais', nivel: 4 },
    ],
  },
  {
    id: 'dispneia', nome: 'Falta de ar / dispneia',
    discriminadores: [...GERAIS,
      { texto: 'SpO₂ < 90% em ar ambiente', nivel: 2 },
      { texto: 'Incapaz de falar frases completas', nivel: 2 },
      { texto: 'SpO₂ 90–94%', nivel: 3 },
      { texto: 'Sibilância com história de asma, sem desconforto importante', nivel: 3 },
      { texto: 'Tosse produtiva sem desconforto', nivel: 4 },
    ],
  },
  {
    id: 'cefaleia-neuro', nome: 'Cefaleia / sinais neurológicos',
    discriminadores: [...GERAIS,
      { texto: 'Déficit neurológico agudo (< 4,5h) — suspeita de AVC', nivel: 2 },
      { texto: 'Cefaleia súbita "a pior da vida"', nivel: 2 },
      { texto: 'Rigidez de nuca com febre', nivel: 2 },
      { texto: 'Cefaleia intensa (dor ≥ 8)', nivel: 3 },
      { texto: 'Cefaleia moderada de padrão habitual', nivel: 4 },
    ],
  },
  {
    id: 'dor-abdominal', nome: 'Dor abdominal',
    discriminadores: [...GERAIS,
      { texto: 'Sangramento digestivo ativo (hematêmese/melena)', nivel: 2 },
      { texto: 'Dor intensa (≥ 8)', nivel: 2 },
      { texto: 'Dor moderada (5–7) ou vômitos persistentes', nivel: 3 },
      { texto: 'Dor leve (≤ 4) recente', nivel: 4 },
      { texto: 'Dor crônica sem alteração do padrão', nivel: 5 },
    ],
  },
  {
    id: 'febre', nome: 'Febre / infecção',
    discriminadores: [...GERAIS,
      { texto: 'Suspeita de sepse (2+ sinais de SIRS e foco infeccioso)', nivel: 2 },
      { texto: 'Imunossuprimido com febre', nivel: 2 },
      { texto: 'Febre ≥ 39 °C', nivel: 3 },
      { texto: 'Febre < 39 °C com bom estado geral', nivel: 4 },
    ],
  },
  {
    id: 'trauma', nome: 'Trauma',
    discriminadores: [...GERAIS,
      { texto: 'Mecanismo de trauma significativo', nivel: 2 },
      { texto: 'Hemorragia não controlada', nivel: 2 },
      { texto: 'Deformidade grosseira / fratura exposta', nivel: 3 },
      { texto: 'Dor moderada após trauma menor', nivel: 4 },
      { texto: 'Escoriação / trauma leve', nivel: 5 },
    ],
  },
  {
    id: 'gestante', nome: 'Gestante / queixa obstétrica', obstetrico: true,
    discriminadores: [...GERAIS,
      { texto: 'Sangramento vaginal intenso', nivel: 1 },
      { texto: 'PA ≥ 160/110 ou sintomas de iminência de eclâmpsia', nivel: 2 },
      { texto: 'Movimentos fetais ausentes / BCF alterado', nivel: 2 },
      { texto: 'Perda de líquido amniótico', nivel: 3 },
      { texto: 'Contrações regulares (trabalho de parto)', nivel: 3 },
      { texto: 'Queixa leve sem alteração materno-fetal', nivel: 4 },
    ],
  },
  {
    id: 'pediatria', nome: 'Criança irritada / doente',
    discriminadores: [...GERAIS,
      { texto: 'Criança hipoativa / letárgica', nivel: 2 },
      { texto: 'Desidratação grave', nivel: 2 },
      { texto: 'Febre em menor de 3 meses', nivel: 2 },
      { texto: 'Choro inconsolável', nivel: 3 },
      { texto: 'Sintomas gripais com bom estado geral', nivel: 5 },
    ],
  },
  {
    id: 'outros', nome: 'Outras queixas / mal-estar no adulto',
    discriminadores: [...GERAIS,
      { texto: 'Alteração aguda do nível de consciência', nivel: 2 },
      { texto: 'Dor moderada ou sinais vitais alterados', nivel: 3 },
      { texto: 'Queixa recente sem sinais de alarme', nivel: 4 },
      { texto: 'Queixa crônica / renovação de receita', nivel: 5 },
    ],
  },
]

/** Tempo-alvo de espera em minutos por nível (para o alerta de tempo estourado na fila). */
export const TEMPO_ALVO_MIN: Record<NivelRisco, number> = { 1: 0, 2: 10, 3: 60, 4: 120, 5: 240 }
