// Instrumentos de avaliação de enfermagem com os descritores de cada item.
// O enfermeiro escolhe o descritor que corresponde ao que observou; a pontuação
// é consequência. Textos resumidos das versões validadas no Brasil
// (Braden — Paranhos & Santos, 1999; Morse — Urbanetto et al., 2013;
// Fugulin — Fugulin, Gaidzinski & Kurcgant, 2005).

export interface OpcaoEscala { valor: number; titulo: string; descricao?: string }
export interface ItemEscala {
  chave: string
  nome: string
  /** De onde vem a informação — orienta como avaliar. */
  fonte: 'observacao' | 'entrevista' | 'prontuario'
  opcoes: OpcaoEscala[]
}
export interface DefinicaoEscala { chave: 'braden' | 'morse' | 'fugulin'; nome: string; objetivo: string; itens: ItemEscala[] }

export const BRADEN: DefinicaoEscala = {
  chave: 'braden', nome: 'Braden', objetivo: 'Risco de lesão por pressão — quanto menor, maior o risco',
  itens: [
    { chave: 'percepcao', nome: 'Percepção sensorial', fonte: 'observacao', opcoes: [
      { valor: 1, titulo: 'Totalmente limitado', descricao: 'Não reage a estímulo doloroso (inconsciente ou sedado) ou não sente dor na maior parte do corpo.' },
      { valor: 2, titulo: 'Muito limitado', descricao: 'Responde somente a estímulo doloroso; comunica desconforto apenas com gemido ou agitação.' },
      { valor: 3, titulo: 'Levemente limitado', descricao: 'Responde a comando verbal, mas nem sempre consegue comunicar desconforto ou necessidade de mudar de posição.' },
      { valor: 4, titulo: 'Nenhuma limitação', descricao: 'Responde a comandos verbais e não tem déficit sensorial.' },
    ] },
    { chave: 'umidade', nome: 'Umidade', fonte: 'observacao', opcoes: [
      { valor: 1, titulo: 'Completamente molhada', descricao: 'Pele quase constantemente úmida por suor ou urina; umidade percebida a cada mobilização.' },
      { valor: 2, titulo: 'Muito molhada', descricao: 'Pele frequentemente úmida; roupa de cama trocada ao menos uma vez por turno.' },
      { valor: 3, titulo: 'Ocasionalmente molhada', descricao: 'Troca extra de roupa de cama aproximadamente uma vez ao dia.' },
      { valor: 4, titulo: 'Raramente molhada', descricao: 'Pele geralmente seca; troca de roupa de cama nos horários de rotina.' },
    ] },
    { chave: 'atividade', nome: 'Atividade', fonte: 'observacao', opcoes: [
      { valor: 1, titulo: 'Acamado', descricao: 'Confinado ao leito.' },
      { valor: 2, titulo: 'Confinado à cadeira', descricao: 'Capacidade de andar muito limitada ou nula; precisa de ajuda para ir à cadeira.' },
      { valor: 3, titulo: 'Anda ocasionalmente', descricao: 'Anda curtas distâncias durante o dia, com ou sem ajuda; passa a maior parte do tempo no leito ou na cadeira.' },
      { valor: 4, titulo: 'Anda frequentemente', descricao: 'Anda fora do quarto pelo menos duas vezes ao dia e dentro dele a cada duas horas.' },
    ] },
    { chave: 'mobilidade', nome: 'Mobilidade', fonte: 'observacao', opcoes: [
      { valor: 1, titulo: 'Totalmente imóvel', descricao: 'Não faz nenhuma mudança de posição do corpo ou extremidades sem ajuda.' },
      { valor: 2, titulo: 'Bastante limitado', descricao: 'Faz pequenas mudanças ocasionais, mas é incapaz de fazer mudanças frequentes ou significativas sozinho.' },
      { valor: 3, titulo: 'Levemente limitado', descricao: 'Faz frequentes, embora pequenas, mudanças de posição sem ajuda.' },
      { valor: 4, titulo: 'Não apresenta limitações', descricao: 'Faz mudanças importantes e frequentes de posição sem ajuda.' },
    ] },
    { chave: 'nutricao', nome: 'Nutrição', fonte: 'entrevista', opcoes: [
      { valor: 1, titulo: 'Muito pobre', descricao: 'Nunca come refeição completa; raramente come mais de 1/3; dieta zero ou só líquidos claros/EV por mais de 5 dias.' },
      { valor: 2, titulo: 'Provavelmente inadequada', descricao: 'Raramente come refeição completa, geralmente metade; ou recebe abaixo da quantidade ideal de dieta enteral.' },
      { valor: 3, titulo: 'Adequada', descricao: 'Come mais da metade da maioria das refeições; ou recebe dieta enteral/parenteral que atende às necessidades.' },
      { valor: 4, titulo: 'Excelente', descricao: 'Come a maior parte de cada refeição; nunca recusa.' },
    ] },
    { chave: 'friccao', nome: 'Fricção e cisalhamento', fonte: 'observacao', opcoes: [
      { valor: 1, titulo: 'Problema', descricao: 'Requer assistência moderada a máxima para se mover; escorrega na cama; espasticidade ou agitação levam a fricção quase constante.' },
      { valor: 2, titulo: 'Problema potencial', descricao: 'Move-se debilmente ou requer mínima assistência; a pele provavelmente desliza contra lençóis ou cadeira.' },
      { valor: 3, titulo: 'Nenhum problema', descricao: 'Move-se sozinho na cama e na cadeira; tem força muscular suficiente para erguer-se completamente.' },
    ] },
  ],
}

export const MORSE: DefinicaoEscala = {
  chave: 'morse', nome: 'Morse', objetivo: 'Risco de queda — quanto maior, maior o risco',
  itens: [
    { chave: 'historico', nome: 'Histórico de quedas', fonte: 'entrevista', opcoes: [
      { valor: 0, titulo: 'Não', descricao: 'Sem queda na internação atual nem nos últimos 3 meses.' },
      { valor: 25, titulo: 'Sim', descricao: 'Queda durante esta internação ou nos últimos 3 meses.' },
    ] },
    { chave: 'diagnostico', nome: 'Diagnóstico secundário', fonte: 'prontuario', opcoes: [
      { valor: 0, titulo: 'Não', descricao: 'Apenas um diagnóstico médico.' },
      { valor: 15, titulo: 'Sim', descricao: 'Mais de um diagnóstico médico registrado.' },
    ] },
    { chave: 'auxilio', nome: 'Auxílio na deambulação', fonte: 'observacao', opcoes: [
      { valor: 0, titulo: 'Nenhum / acamado / auxiliado por profissional', descricao: 'Anda sem apoio, está restrito ao leito ou só deambula com a equipe.' },
      { valor: 15, titulo: 'Muletas, bengala ou andador' },
      { valor: 30, titulo: 'Apoia-se no mobiliário', descricao: 'Segura-se em móveis e paredes para andar.' },
    ] },
    { chave: 'terapiaEv', nome: 'Terapia endovenosa / dispositivo', fonte: 'prontuario', opcoes: [
      { valor: 0, titulo: 'Não' },
      { valor: 20, titulo: 'Sim', descricao: 'Acesso venoso, infusão contínua ou dispositivo salinizado.' },
    ] },
    { chave: 'marcha', nome: 'Marcha', fonte: 'observacao', opcoes: [
      { valor: 0, titulo: 'Normal / acamado / cadeira de rodas' },
      { valor: 10, titulo: 'Fraca', descricao: 'Curvado, passos curtos, pode arrastar os pés, mas mantém o equilíbrio.' },
      { valor: 20, titulo: 'Comprometida / cambaleante', descricao: 'Dificuldade para levantar, cabeça baixa, apoia-se para manter o equilíbrio.' },
    ] },
    { chave: 'mental', nome: 'Estado mental', fonte: 'observacao', opcoes: [
      { valor: 0, titulo: 'Orientado / reconhece suas limitações', descricao: 'Ao perguntar "consegue ir ao banheiro sozinho?", a resposta é coerente com a avaliação.' },
      { valor: 15, titulo: 'Superestima a capacidade / esquece limitações' },
    ] },
  ],
}

const nivel = (a: string, b: string, c: string, d: string): OpcaoEscala[] => [
  { valor: 1, titulo: a }, { valor: 2, titulo: b }, { valor: 3, titulo: c }, { valor: 4, titulo: d },
]
export const FUGULIN: DefinicaoEscala = {
  chave: 'fugulin', nome: 'Fugulin', objetivo: 'Grau de dependência da enfermagem — orienta o dimensionamento',
  itens: [
    { chave: 'estadoMental', nome: 'Estado mental', fonte: 'observacao', opcoes: nivel('Orientado no tempo e espaço', 'Períodos de desorientação', 'Períodos de inconsciência', 'Inconsciente') },
    { chave: 'oxigenacao', nome: 'Oxigenação', fonte: 'prontuario', opcoes: nivel('Não depende de oxigênio', 'Uso intermitente de máscara ou cateter de O2', 'Uso contínuo de máscara ou cateter de O2', 'Ventilação mecânica') },
    { chave: 'sinaisVitais', nome: 'Sinais vitais', fonte: 'prontuario', opcoes: nivel('Controle de rotina (8/8h)', 'Controle em intervalos de 6h', 'Controle em intervalos de 4h', 'Controle em intervalos ≤ 2h') },
    { chave: 'motilidade', nome: 'Motilidade', fonte: 'observacao', opcoes: nivel('Movimenta todos os segmentos', 'Limitação de movimentos', 'Dificuldade para movimentar segmentos; mudança de decúbito com auxílio', 'Incapaz de movimentar qualquer segmento; mudança de decúbito pela equipe') },
    { chave: 'deambulacao', nome: 'Deambulação', fonte: 'observacao', opcoes: nivel('Ambulante', 'Necessita de auxílio para deambular', 'Locomoção em cadeira de rodas', 'Restrito ao leito') },
    { chave: 'alimentacao', nome: 'Alimentação', fonte: 'prontuario', opcoes: nivel('Autossuficiente', 'Por boca, com auxílio', 'Por sonda nasogástrica/enteral', 'Por cateter central (NPT)') },
    { chave: 'cuidadoCorporal', nome: 'Cuidado corporal', fonte: 'observacao', opcoes: nivel('Autossuficiente', 'Auxílio no banho de chuveiro e/ou higiene oral', 'Banho de chuveiro e higiene oral realizados pela enfermagem', 'Banho no leito e higiene oral realizados pela enfermagem') },
    { chave: 'eliminacao', nome: 'Eliminação', fonte: 'observacao', opcoes: nivel('Autossuficiente', 'Uso de vaso sanitário com auxílio', 'Uso de comadre ou eliminações no leito', 'Evacuação no leito e uso de sonda vesical') },
    { chave: 'terapeutica', nome: 'Terapêutica', fonte: 'prontuario', opcoes: nivel('IM ou VO', 'EV intermitente', 'EV contínua ou por sonda', 'Uso de drogas vasoativas') },
    { chave: 'integridade', nome: 'Integridade cutâneo-mucosa', fonte: 'observacao', opcoes: nivel('Pele íntegra', 'Alteração da cor da pele e/ou solução de continuidade em até 1 área', 'Solução de continuidade em 2 ou mais áreas', 'Destruição da derme, epiderme, músculos e articulações') },
    { chave: 'curativo', nome: 'Curativo', fonte: 'observacao', opcoes: nivel('Sem curativo ou limpeza da ferida/incisão', 'Curativo realizado 1 vez ao dia', 'Curativo realizado 2 vezes ao dia', 'Curativo realizado 3 vezes ao dia ou mais') },
    { chave: 'tempoCurativo', nome: 'Tempo utilizado no curativo', fonte: 'observacao', opcoes: nivel('Sem curativo ou até 15 minutos', '15 a 30 minutos', '30 a 60 minutos', 'Acima de 60 minutos') },
  ],
}

export const ESCALAS = [BRADEN, MORSE, FUGULIN] as const

export const FONTE_META = {
  observacao: 'Observar/examinar',
  entrevista: 'Perguntar ao paciente/família',
  prontuario: 'Conferir no prontuário',
} as const

/** Medidas de cuidado disparadas pela classificação (alimentam a SAE). */
export function planoPorEscala(escala: DefinicaoEscala['chave'], total: number): string[] {
  if (escala === 'braden') {
    if (total <= 12) return ['Mudança de decúbito a cada 2 horas', 'Colchão de ar/pressão alternada', 'Proteção de proeminências ósseas', 'Inspeção da pele a cada turno', 'Avaliação nutricional']
    if (total <= 14) return ['Mudança de decúbito a cada 2 horas', 'Hidratação da pele', 'Inspeção da pele a cada turno']
    if (total <= 18) return ['Estimular mobilização', 'Manter pele limpa e seca']
    return []
  }
  if (escala === 'morse') {
    if (total >= 45) return ['Pulseira de risco de queda', 'Grades elevadas', 'Cama na posição mais baixa', 'Acompanhar na deambulação', 'Campainha ao alcance']
    if (total >= 25) return ['Orientar paciente e família sobre risco de queda', 'Campainha ao alcance', 'Calçado antiderrapante']
    return []
  }
  if (total >= 35) return ['Cuidados intensivos — relação 1 profissional para até 2 pacientes (COFEN 543/2017)']
  if (total >= 28) return ['Cuidados semi-intensivos — reforçar dimensionamento']
  return []
}
