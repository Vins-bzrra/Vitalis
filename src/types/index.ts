// ---------------------------------------------------------------------------
// Entidades centrais do Prontuário Digital
// ---------------------------------------------------------------------------

export type Sexo = 'Masculino' | 'Feminino' | 'Intersexo' | 'Indeterminado'

export type StatusAtendimento =
  | 'aguardando_triagem'
  | 'aguardando_atendimento'
  | 'em_atendimento'
  | 'em_observacao'
  | 'internado'
  | 'em_transferencia'
  | 'em_alta'
  | 'alta_realizada'
  | 'obito'

export type NivelRisco = 1 | 2 | 3 | 4 | 5 // 1 = emergência, 5 = não urgente

export interface ClassificacaoRisco {
  nivel: NivelRisco
  cor: string
  label: string
  tempoMaximoEspera: string
}

export interface Alergia {
  id: string
  substancia: string
  tipo: 'medicamento' | 'alimento' | 'outro'
  gravidade: 'leve' | 'moderada' | 'grave'
  reacao: string
  identificadoEm: string
}

export interface Comorbidade {
  id: string
  nome: string
  desde?: string
}

export interface Problema {
  id: string
  nome: string
  status: 'ativo' | 'resolvido' | 'cronico'
  cid?: string
  dataIdentificacao: string
  profissional: string
  evolucao: string
  condutas: string[]
}

export interface Medicamento {
  id: string
  nome: string
  dose: string
  via: string
  frequencia: string
  uso: 'continuo' | 'temporario'
  inicioEm: string
}

export interface HistoricoFamiliar {
  id: string
  parentesco: string
  condicao: string
}

export interface ResumoClinico {
  problemasAtivos: Problema[]
  comorbidades: Comorbidade[]
  alergias: Alergia[]
  medicamentosEmUso: Medicamento[]
  cirurgiasAnteriores: { id: string; nome: string; data: string; local: string }[]
  historicoFamiliar: HistoricoFamiliar[]
  historicoSocial: string
  observacoesImportantes: string
}

export interface EnderecoDetalhado {
  cep: string
  logradouro: string
  numero: string
  complemento?: string
  bairro: string
  cidade: string
  estado: string
}

export interface ContatoEmergencia {
  nome: string
  telefone: string
  parentesco: string
}

export interface ResponsavelPaciente {
  nome: string
  cpf: string
  parentesco: string
  telefone: string
}

export interface ConsentimentosPaciente {
  atendimento: boolean
  tratamentoDados: boolean
  termoAutorizacao: boolean
  /** Trilha de cada aceite/revogação (estrutura LGPD — não efetiva no protótipo). */
  registros?: RegistroConsentimento[]
}

export interface Paciente {
  id: string
  nome: string
  nomeSocial?: string
  avatarUrl?: string
  sexo: Sexo
  dataNascimento: string
  cpf: string
  cartaoSus: string
  rg?: string
  estadoCivil?: string
  nacionalidade?: string
  naturalidade?: string
  profissao?: string
  numeroProntuario: string
  /**
   * Código curto e único do paciente na instituição (equivalente ao "RG do
   * hospital" citado pela usuária — não confundir com o RG civil). Usado para
   * localizar o paciente rapidamente no painel, na busca e nas etiquetas.
   */
  codigoPaciente?: string
  telefone: string
  telefoneSecundario?: string
  email?: string
  endereco: string
  enderecoDetalhado?: EnderecoDetalhado
  contatoEmergencia?: ContatoEmergencia
  responsavel?: ResponsavelPaciente
  consentimentos?: ConsentimentosPaciente
  statusAtual: StatusAtendimento
  setorAtual?: string
  leitoAtual?: string
  medicoResponsavel?: string
  entradaEm?: string
  isolamento?: string
  ultimoAtendimentoEm?: string
  cadastradoEm?: string
  atualizadoEm?: string
  resumoClinico: ResumoClinico
// ---- Dados demográficos complementares (SUS / CNS) ----
  nomeMae?: string
  nomePai?: string
  racaCor?: RacaCor
  etnia?: string
  identidadeGenero?: string
  orientacaoSexual?: string
  escolaridade?: Escolaridade
  cbo?: string
  situacaoRua?: boolean
  idioma?: string
  necessidadesEspeciais?: string
  pessoaComDeficiencia?: string
  convenio?: ConvenioPaciente
  doadorOrgaos?: boolean
  tipoSanguineo?: 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-'
  diretivas?: DiretivasAntecipadas
  obito?: ObitoPaciente
  gestante?: boolean
}

// ---- Atendimento / Jornada -------------------------------------------------

export type TipoEventoTimeline =
  | 'entrada'
  | 'acolhimento'
  | 'triagem'
  | 'classificacao_risco'
  | 'consulta'
  | 'exame'
  | 'prescricao'
  | 'medicacao'
  | 'evolucao'
  | 'internacao'
  | 'transferencia'
  | 'alta'

export interface EventoTimeline {
  id: string
  tipo: TipoEventoTimeline
  data: string
  hora: string
  profissional: string
  setor: string
  descricao: string
  documentos?: string[]
}

export interface SinaisVitais {
  id: string
  data: string
  hora: string
  pressaoArterial: string
  frequenciaCardiaca: number
  frequenciaRespiratoria: number
  saturacao: number
  temperatura: number
  glicemia?: number
  peso?: number
  altura?: number
  dor: number
  nivelConsciencia: string
  glasgow?: { ocular: number; verbal: number; motora: number }
  avpu?: 'A' | 'V' | 'P' | 'U'
  escalaDor?: 'numerica' | 'faces' | 'flacc'
  momentoGlicemia?: 'jejum' | 'pos_prandial' | 'aleatoria'
  suporteO2?: 'ar_ambiente' | 'cateter' | 'mascara' | 'vni' | 'iot'
  fluxoO2?: number
  perimetroCefalico?: number
}

export interface Triagem {
  id: string
  data: string
  hora: string
  profissional: string
  vitais: SinaisVitais
  queixaPrincipal: string
  observacoes: string
  classificacaoRisco: ClassificacaoRisco
  fluxograma?: string
  discriminador?: string
  reclassificacao?: { nivelAnterior: NivelRisco; motivo: string }
  obstetrica?: DadosObstetricos
}

export interface EvolucaoMedica {
  id: string
  data: string
  hora: string
  profissional: string
  anamnese: string
  exameFisico: string
  hipotesesDiagnosticas: string[]
  diagnosticosConfirmados: string[]
  conduta: string
  planoTerapeutico: string
  encaminhamentos?: string[]
  assinatura?: AssinaturaSimulada
  adendos?: Adendo[]
}

// Evolução em texto livre: cada médico escreve na ordem e no formato da sua
// especialidade, opcionalmente partindo de um modelo (ver ModeloEvolucao).
export interface EvolucaoLivre {
  id: string
  data: string
  hora: string
  profissional: string
  especialidade?: string
  texto: string
  assinatura?: AssinaturaSimulada
  adendos?: Adendo[]
}

export interface ModeloEvolucao {
  id: string
  nome: string
  especialidade: string
  texto: string
  proprio?: boolean
}

export interface ItemReceita {
  medicamento: string
  posologia: string
  quantidade: string
}

export interface ModeloReceita {
  id: string
  nome: string
  itens: ItemReceita[]
  orientacoes?: string
}

export interface EvolucaoEnfermagem {
  id: string
  data: string
  hora: string
  profissional: string
  texto: string
  balancoHidrico?: string
  escalas?: string
  cuidadosRealizados: string[]
  intercorrencias?: string
  balanco?: BalancoHidrico
  escalasEstruturadas?: EscalasEnfermagem
  sae?: ProcessoEnfermagem
  assinatura?: AssinaturaSimulada
}

export interface Diagnostico {
  id: string
  nome: string
  cid: string
  tipo: 'hipotese' | 'confirmado'
  data: string
}

export interface ItemPrescricao {
  id: string
  medicamento: string
  dose: string
  via: string
  frequencia: string
  horarios: string[]
  duracao: string
  observacoes?: string
  categoria?: CategoriaItemPrescricao
  unidadeDose?: string
  diluicao?: string
  volumeMl?: number
  tempoInfusao?: string
  seNecessario?: boolean
  criterioSeNecessario?: string
  doseMaximaDiaria?: string
  urgencia?: 'rotina' | 'agora' | 'urgente'
  altaVigilancia?: boolean
  antimicrobiano?: boolean
  justificativaAntimicrobiano?: string
  duplaChecagem?: { por: string; em: string }
}

export interface Prescricao {
  id: string
  data: string
  hora: string
  profissional: string
  itens: ItemPrescricao[]
  status: 'ativa' | 'suspensa' | 'concluida'
  validaAte?: string
  assinatura?: AssinaturaSimulada
  alertasIgnorados?: { alerta: string; justificativa: string }[]
}

export type StatusAdministracao = 'administrado' | 'pendente' | 'recusado' | 'suspenso' | 'atrasado'

export interface AdministracaoMedicamento {
  id: string
  prescricaoItemId: string
  medicamento: string
  dose: string
  horarioPrevisto: string
  horarioReal?: string
  status: StatusAdministracao
  responsavel?: string
  observacao?: string
  checagemBeiraLeito?: { pulseira: boolean; medicamento: boolean; em: string }
  lote?: string
}

export type StatusExame = 'solicitado' | 'aguardando_realizacao' | 'realizado' | 'resultado_disponivel' | 'resultado_critico'

export interface ResultadoExame {
  parametro: string
  valor: string
  unidade: string
  referencia: string
  alterado: boolean
  critico?: boolean
}

export interface Exame {
  id: string
  nome: string
  tipo: 'laboratorial' | 'imagem' | 'outro'
  solicitadoEm: string
  solicitadoPor: string
  status: StatusExame
  realizadoEm?: string
  resultados?: ResultadoExame[]
  historicoParametro?: { data: string; valor: number }[]
  laudo?: string
  material?: string
  jejum?: string
  justificativa?: string
  cid?: string
  prioridade?: 'rotina' | 'urgente'
  codigoSigtap?: string
  coleta?: { por: string; em: string; tubo: string }
  cienciaCritico?: { comunicadoA: string; por: string; em: string }
}

export interface Leito {
  id: string
  numero: string
  setor: string
  quarto: string
  status: 'livre' | 'ocupado' | 'higienizacao' | 'bloqueado' | 'manutencao'
  pacienteId?: string
  isolamento?: boolean
  statusDesde?: string
  previsaoAlta?: string
}

export interface Internacao {
  id: string
  pacienteId: string
  leitoId: string
  dataEntrada: string
  motivo: string
  medicoResponsavel: string
  status: 'ativa' | 'finalizada'
  numeroAih?: string
  carater?: 'eletiva' | 'urgencia'
  cidPrincipal?: string
  cidSecundarios?: string[]
  previsaoAlta?: string
  numeroRegulacao?: string
}

export interface Transferencia {
  id: string
  data: string
  hora: string
  origemSetor: string
  origemLeito?: string
  destinoSetor: string
  destinoLeito?: string
  motivo: string
  responsavel: string
}

export interface Alta {
  id: string
  data: string
  hora: string
  diagnosticoFinal: string
  resumoInternacao: string
  procedimentosRealizados: string[]
  examesRelevantes: string[]
  medicamentosPrescritos: string[]
  orientacoes: string
  retorno: string
  encaminhamentos: string[]
  medicoResponsavel: string
  tipoAlta?: TipoAlta
  reconciliacao?: { medicamento: string; conduta: 'manter' | 'suspender' | 'alterar' | 'novo'; observacao?: string }[]
  assinatura?: AssinaturaSimulada
}

export type TipoDocumento = 'atestado' | 'receita' | 'relatorio' | 'termo' | 'laudo' | 'alta' | 'anexo'

export interface Documento {
  id: string
  tipo: TipoDocumento
  titulo: string
  criadoEm: string
  autor: string
  assinado: boolean
  assinatura?: AssinaturaSimulada
  adendos?: Adendo[]
  codigoValidacao?: string
}

export interface AnotacaoMultiprofissional {
  id: string
  data: string
  hora: string
  autor: string
  perfil: PerfilUsuario
  tipo: 'clinica' | 'mensagem_interna' | 'pendencia' | 'solicitacao'
  texto: string
  resolvida?: boolean
}

export type PerfilUsuario =
  | 'administrador'
  | 'medico'
  | 'enfermeiro'
  | 'tecnico_enfermagem'
  | 'recepcao'
  | 'laboratorio'
  | 'farmacia'
  | 'gestao'

export interface Usuario {
  id: string
  nome: string
  email: string
  perfil: PerfilUsuario
  registro?: string
  ativo: boolean
  avatarUrl?: string
}

export interface AuditLogEntry {
  id: string
  data: string
  hora: string
  usuario: string
  perfil: PerfilUsuario
  acao: string
  entidade: string
  entidadeId: string
  detalhes: string
  tipo?: TipoAcessoAuditoria
  justificativa?: string
}

export type TipoAtendimento =
  | 'emergencia' | 'pronto_atendimento' | 'consulta' | 'retorno' | 'procedimento' | 'avaliacao'
  // valores legados, mantidos para compatibilidade com dados já cadastrados
  | 'ambulatorial' | 'internacao'

export type EtapaFluxoAtendimento =
  | 'aberto' | 'acolhimento' | 'triagem' | 'aguardando_medico' | 'em_avaliacao' | 'concluido'

export interface Acolhimento {
  data: string
  hora: string
  profissional: string
  motivoProcura: string
  queixaPrincipal: string
  inicioSintomas: string
  caracteristicas: string
  observacoes: string
  prioridadePercebida: string
  atendimentoImediato: boolean
}

export interface Atendimento {
  id: string
  pacienteId: string
  numero: string
  tipo: TipoAtendimento
  etapaFluxo?: EtapaFluxoAtendimento
  dataEntrada: string
  status: StatusAtendimento
  setor: string
  motivoEntrada: string
  /** Especialidade para a qual a avaliação foi solicitada (clínica médica, cirurgia, cardiologia...). */
  especialidadeSolicitada?: string
  /** Atendimento prioritário por lei (idoso, gestante, PcD...). Idosos 60+ são detectados automaticamente. */
  prioridade?: string
  queixaPrincipal: string
  historiaDoencaAtual: string
  acolhimento?: Acolhimento
  timeline: EventoTimeline[]
  triagens: Triagem[]
  evolucoesMedicas: EvolucaoMedica[]
  evolucoesLivres?: EvolucaoLivre[]
  evolucoesEnfermagem: EvolucaoEnfermagem[]
  diagnosticos: Diagnostico[]
  prescricoes: Prescricao[]
  administracoes: AdministracaoMedicamento[]
  exames: Exame[]
  documentos: Documento[]
  anotacoes: AnotacaoMultiprofissional[]
  internacao?: Internacao
  transferencias: Transferencia[]
  alta?: Alta
  dispositivos?: DispositivoInvasivo[]
  lesoes?: LesaoCurativo[]
  convenio?: ConvenioPaciente
  horaPrimeiroAtendimentoMedico?: string
  horaTriagem?: string
}

export interface AtendimentoHistoricoResumo {
  id: string
  ano: number
  data: string
  tipo: string
  titulo: string
  setor: string
  status: string
}

// ===========================================================================
// Extensões do modelo — cadastro SUS, segurança clínica, operação
// ===========================================================================

export interface RegistroConsentimento {
  id: string
  tipo: 'atendimento' | 'tratamentoDados' | 'termoAutorizacao' | 'compartilhamento' | 'pesquisa'
  aceito: boolean
  data: string
  versaoTermo: string
  coletadoPor: string
  meio: 'presencial' | 'digital' | 'responsavel'
}

export type RacaCor = 'Branca' | 'Preta' | 'Parda' | 'Amarela' | 'Indígena' | 'Sem informação'
export type Escolaridade =
  | 'Sem escolaridade' | 'Fundamental incompleto' | 'Fundamental completo' | 'Médio incompleto'
  | 'Médio completo' | 'Superior incompleto' | 'Superior completo' | 'Pós-graduação'

export interface ConvenioPaciente {
  tipo: 'SUS' | 'convenio' | 'particular'
  operadora?: string
  registroAns?: string
  plano?: string
  carteirinha?: string
  validade?: string
}

export interface DiretivasAntecipadas {
  ordemNaoReanimar: boolean
  descricao?: string
  registradoEm?: string
  registradoPor?: string
}

export interface ObitoPaciente {
  data: string
  hora: string
  causaBasica: string
  cid?: string
  numeroDO: string
  medicoAtestante: string
}

export interface DadosObstetricos {
  dum?: string
  idadeGestacionalSemanas?: number
  bcf?: number
  perdas?: string
  movimentosFetais?: 'presentes' | 'diminuidos' | 'ausentes'
}

/** Assinatura SIMULADA — o protótipo não usa certificado ICP-Brasil. */
export interface AssinaturaSimulada {
  por: string
  registro?: string
  em: string
  hash: string
}

export interface Adendo {
  id: string
  autor: string
  em: string
  texto: string
}

export interface BalancoHidrico {
  turno: 'M' | 'T' | 'N'
  entradas: { descricao: string; ml: number }[]
  saidas: { descricao: string; ml: number }[]
}

export interface EscalasEnfermagem {
  braden?: number
  morse?: number
  fugulin?: number
  /** Descritor escolhido em cada item: respostas.braden.percepcao = 3 */
  respostas?: Partial<Record<'braden' | 'morse' | 'fugulin', Record<string, number>>>
  avaliadoEm?: string
  avaliadoPor?: string
}

export interface ProcessoEnfermagem {
  diagnosticos: string[]
  intervencoes: string[]
  resultadosEsperados: string[]
}

export interface DispositivoInvasivo {
  id: string
  tipo: 'CVC' | 'PICC' | 'AVP' | 'SVD' | 'SNE' | 'TOT' | 'TQT' | 'Dreno' | 'Outro'
  local: string
  inseridoEm: string
  inseridoPor: string
  removidoEm?: string
}

export interface LesaoCurativo {
  id: string
  tipo: 'lesao_pressao' | 'ferida_operatoria' | 'queimadura' | 'outra'
  local: string
  estagio?: string
  cobertura: string
  trocaEm: string
  observacao?: string
}

export type CategoriaItemPrescricao = 'medicamento' | 'dieta' | 'cuidado' | 'oxigenio' | 'hemoderivado' | 'procedimento'

export type TipoAlta = 'melhorada' | 'curada' | 'a_pedido' | 'evasao' | 'transferencia' | 'obito'

export type TipoAcessoAuditoria = 'visualizacao' | 'alteracao' | 'quebra_vidro' | 'exportacao' | 'negado' | 'login'

export interface OrdemHigienizacao {
  id: string
  leitoId: string
  tipo: 'concorrente' | 'terminal'
  abertaEm: string
  iniciadaEm?: string
  concluidaEm?: string
  responsavel?: string
}

export interface ItemPassagemPlantao {
  pacienteId: string
  situacao: string
  breveHistorico: string
  avaliacao: string
  recomendacao: string
}

/** Passagem médica no modelo I-PASS (Illness severity, Patient summary, Action list, Situation awareness, Synthesis). */
export interface ItemIPass {
  pacienteId: string
  gravidade: 'estavel' | 'observacao' | 'instavel'
  resumo: string
  acoes: { texto: string; responsavel?: string; feita?: boolean }[]
  contingencia: string
  sintese?: string
}

export type CategoriaPlantao = 'medica' | 'enfermagem'

export interface PassagemPlantao {
  id: string
  categoria: CategoriaPlantao
  setor: string
  turno: 'M' | 'T' | 'N'
  data: string
  entreguePor: string
  recebidoPor?: string
  recebidoEm?: string
  /** SBAR — usado na passagem de enfermagem. */
  itens: ItemPassagemPlantao[]
  /** I-PASS — usado na passagem médica. */
  itensMedicos?: ItemIPass[]
}

export type StatusAgendamento = 'agendado' | 'confirmado' | 'chegou' | 'em_atendimento' | 'atendido' | 'faltou' | 'cancelado'

export interface Agendamento {
  id: string
  pacienteId: string
  profissional: string
  especialidade: string
  data: string
  hora: string
  duracaoMin: number
  tipo: 'primeira_vez' | 'retorno' | 'procedimento' | 'teleconsulta'
  status: StatusAgendamento
  observacao?: string
}

export interface ChamadaPainel {
  id: string
  senha: string
  pacienteId: string
  nomeExibicao: string
  destino: string
  chamadoPor: string
  em: string
  prioridade: 'normal' | 'preferencial' | 'emergencia'
}

export interface LoteEstoque {
  id: string
  medicamento: string
  lote: string
  validade: string
  quantidade: number
  unidade: string
  controlado?: 'A1' | 'A2' | 'A3' | 'B1' | 'B2' | 'C1' | 'C5'
  altaVigilancia?: boolean
}

export interface MovimentoControlado {
  id: string
  data: string
  medicamento: string
  lote: string
  tipo: 'entrada' | 'dispensacao' | 'perda' | 'devolucao'
  quantidade: number
  pacienteId?: string
  receitaNumero?: string
  responsavel: string
}

export interface ItemConta {
  codigo: string
  tabela: 'SIGTAP' | 'TUSS'
  descricao: string
  quantidade: number
  valorUnitario: number
}

export interface ContaFaturamento {
  id: string
  atendimentoId: string
  pacienteId: string
  modalidade: 'AIH' | 'BPA' | 'TISS'
  competencia: string
  status: 'aberta' | 'em_auditoria' | 'fechada' | 'enviada' | 'glosada'
  itens: ItemConta[]
  glosas?: string[]
}
