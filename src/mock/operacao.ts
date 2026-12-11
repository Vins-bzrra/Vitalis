import type {
  Agendamento, ChamadaPainel, ContaFaturamento, LoteEstoque, MovimentoControlado,
  OrdemHigienizacao, PassagemPlantao,
} from '@/types'

// Data "de hoje" fixa do protótipo — mesma usada pelos demais mocks.
export const HOJE = '2026-09-25'

export const AGENDAMENTOS: Agendamento[] = [
  { id: 'ag-001', pacienteId: 'pac-006', profissional: 'Dra. Camila Ferraz', especialidade: 'Clínica Médica', data: HOJE, hora: '08:00', duracaoMin: 20, tipo: 'retorno', status: 'atendido' },
  { id: 'ag-002', pacienteId: 'pac-003', profissional: 'Dra. Helena Prado', especialidade: 'Pediatria', data: HOJE, hora: '08:30', duracaoMin: 30, tipo: 'primeira_vez', status: 'chegou' },
  { id: 'ag-003', pacienteId: 'pac-007', profissional: 'Dra. Camila Ferraz', especialidade: 'Clínica Médica', data: HOJE, hora: '09:00', duracaoMin: 20, tipo: 'retorno', status: 'confirmado', observacao: 'Gestante — trazer cartão pré-natal' },
  { id: 'ag-004', pacienteId: 'pac-002', profissional: 'Dr. André Bittencourt', especialidade: 'Cardiologia', data: HOJE, hora: '10:00', duracaoMin: 30, tipo: 'primeira_vez', status: 'agendado' },
  { id: 'ag-005', pacienteId: 'pac-008', profissional: 'Dra. Helena Prado', especialidade: 'Pediatria', data: HOJE, hora: '10:30', duracaoMin: 30, tipo: 'retorno', status: 'faltou' },
  { id: 'ag-006', pacienteId: 'pac-004', profissional: 'Dr. André Bittencourt', especialidade: 'Cardiologia', data: HOJE, hora: '14:00', duracaoMin: 20, tipo: 'teleconsulta', status: 'agendado' },
  { id: 'ag-007', pacienteId: 'pac-005', profissional: 'Dra. Camila Ferraz', especialidade: 'Clínica Médica', data: '2026-09-26', hora: '08:00', duracaoMin: 20, tipo: 'retorno', status: 'agendado' },
  { id: 'ag-008', pacienteId: 'pac-001', profissional: 'Dr. Fernando Aquino', especialidade: 'Endocrinologia', data: '2026-10-06', hora: '09:00', duracaoMin: 30, tipo: 'retorno', status: 'agendado', observacao: 'Retorno pós-alta' },
]

export const PROFISSIONAIS_AGENDA = [
  { nome: 'Dr. Fernando Aquino', especialidade: 'Endocrinologia' },
  { nome: 'Dra. Camila Ferraz', especialidade: 'Clínica Médica' },
  { nome: 'Dr. André Bittencourt', especialidade: 'Cardiologia' },
  { nome: 'Dra. Helena Prado', especialidade: 'Pediatria' },
]

export const CHAMADAS: ChamadaPainel[] = [
  { id: 'ch-001', senha: 'P012', pacienteId: 'pac-006', nomeExibicao: 'Roberto A.', destino: 'Consultório 2', chamadoPor: 'Dra. Camila Ferraz', em: `${HOJE}T08:02:00`, prioridade: 'preferencial' },
  { id: 'ch-002', senha: 'N045', pacienteId: 'pac-003', nomeExibicao: 'Ana Beatriz R.', destino: 'Classificação de risco', chamadoPor: 'Enf. Patrícia Gomes', em: `${HOJE}T08:40:00`, prioridade: 'normal' },
]

export const ESTOQUE: LoteEstoque[] = [
  { id: 'lt-001', medicamento: 'Ceftriaxona 1g', lote: 'CF2409A', validade: '2027-03-31', quantidade: 84, unidade: 'frasco-ampola' },
  { id: 'lt-002', medicamento: 'Azitromicina 500mg', lote: 'AZ2311B', validade: '2026-10-15', quantidade: 22, unidade: 'frasco-ampola' },
  { id: 'lt-003', medicamento: 'Insulina Regular 100UI/mL', lote: 'IR2502C', validade: '2026-12-20', quantidade: 15, unidade: 'frasco', altaVigilancia: true },
  { id: 'lt-004', medicamento: 'Paracetamol 750mg', lote: 'PC2501D', validade: '2028-01-31', quantidade: 600, unidade: 'comprimido' },
  { id: 'lt-005', medicamento: 'Morfina 10mg/mL', lote: 'MF2406E', validade: '2027-06-30', quantidade: 40, unidade: 'ampola', controlado: 'A1', altaVigilancia: true },
  { id: 'lt-006', medicamento: 'Diazepam 10mg', lote: 'DZ2402F', validade: '2026-10-05', quantidade: 120, unidade: 'comprimido', controlado: 'B1' },
  { id: 'lt-007', medicamento: 'Cloreto de potássio 19,1%', lote: 'KC2405G', validade: '2027-02-28', quantidade: 60, unidade: 'ampola', altaVigilancia: true },
  { id: 'lt-008', medicamento: 'Heparina 5.000UI/mL', lote: 'HP2403H', validade: '2026-09-30', quantidade: 18, unidade: 'frasco', altaVigilancia: true },
  { id: 'lt-009', medicamento: 'Fenobarbital 100mg', lote: 'FB2312I', validade: '2027-08-31', quantidade: 90, unidade: 'comprimido', controlado: 'B1' },
]

export const MOVIMENTOS_CONTROLADOS: MovimentoControlado[] = [
  { id: 'mv-001', data: '2026-09-23', medicamento: 'Morfina 10mg/mL', lote: 'MF2406E', tipo: 'entrada', quantidade: 50, responsavel: 'Bruno Salles' },
  { id: 'mv-002', data: '2026-09-24', medicamento: 'Morfina 10mg/mL', lote: 'MF2406E', tipo: 'dispensacao', quantidade: 6, pacienteId: 'pac-006', receitaNumero: 'NA-0012345', responsavel: 'Bruno Salles' },
  { id: 'mv-003', data: '2026-09-24', medicamento: 'Morfina 10mg/mL', lote: 'MF2406E', tipo: 'perda', quantidade: 1, responsavel: 'Bruno Salles' },
  { id: 'mv-004', data: '2026-09-25', medicamento: 'Diazepam 10mg', lote: 'DZ2402F', tipo: 'dispensacao', quantidade: 3, pacienteId: 'pac-004', receitaNumero: 'NB-0098876', responsavel: 'Bruno Salles' },
  { id: 'mv-005', data: '2026-09-25', medicamento: 'Morfina 10mg/mL', lote: 'MF2406E', tipo: 'dispensacao', quantidade: 3, pacienteId: 'pac-005', receitaNumero: 'NA-0012351', responsavel: 'Bruno Salles' },
]

export const CONTAS: ContaFaturamento[] = [
  {
    id: 'cta-001', atendimentoId: 'atd-001', pacienteId: 'pac-001', modalidade: 'AIH', competencia: '2026-09', status: 'aberta',
    itens: [
      { codigo: '03.03.14.008-9', tabela: 'SIGTAP', descricao: 'Tratamento de pneumonias ou influenza (gripe)', quantidade: 1, valorUnitario: 503.44 },
      { codigo: '08.02.01.008-3', tabela: 'SIGTAP', descricao: 'Diária de UTI adulto — tipo II', quantidade: 5, valorUnitario: 478.72 },
      { codigo: '02.02.02.038-0', tabela: 'SIGTAP', descricao: 'Hemograma completo', quantidade: 4, valorUnitario: 4.11 },
      { codigo: '02.04.03.015-3', tabela: 'SIGTAP', descricao: 'Radiografia de tórax (PA e perfil)', quantidade: 2, valorUnitario: 9.5 },
    ],
  },
  {
    id: 'cta-002', atendimentoId: 'atd-002', pacienteId: 'pac-002', modalidade: 'TISS', competencia: '2026-09', status: 'em_auditoria',
    itens: [
      { codigo: '10101039', tabela: 'TUSS', descricao: 'Consulta em pronto-socorro', quantidade: 1, valorUnitario: 180 },
      { codigo: '40301630', tabela: 'TUSS', descricao: 'Eletrocardiograma convencional', quantidade: 2, valorUnitario: 35.6 },
      { codigo: '40316521', tabela: 'TUSS', descricao: 'Troponina — pesquisa e/ou dosagem', quantidade: 2, valorUnitario: 52.3 },
    ],
    glosas: ['Troponina 2ª dosagem sem justificativa clínica anexada'],
  },
  {
    id: 'cta-003', atendimentoId: 'atd-003', pacienteId: 'pac-003', modalidade: 'BPA', competencia: '2026-09', status: 'fechada',
    itens: [{ codigo: '03.01.01.007-2', tabela: 'SIGTAP', descricao: 'Consulta médica em atenção especializada', quantidade: 1, valorUnitario: 10 }],
  },
]

export const PASSAGENS_PLANTAO: PassagemPlantao[] = [
  {
    id: 'pp-001', categoria: 'enfermagem', setor: 'UTI Geral', turno: 'N', data: '2026-09-24', entreguePor: 'Enf. Patrícia Gomes', recebidoPor: 'Enf. Patrícia Gomes', recebidoEm: '2026-09-25T07:10:00',
    itens: [
      {
        pacienteId: 'pac-001',
        situacao: 'PAC + DM2 descompensada, D5 de ATB. Estável, SpO2 94% com O2 2 L/min.',
        breveHistorico: 'Internada 20/09 por insuficiência respiratória. Alergia grave a dipirona.',
        avaliacao: 'Glicemias 160–210. Diurese adequada. LPP estágio 1 sacral.',
        recomendacao: 'Glicemia 6/6h, decúbito 2/2h, avaliar desmame de O2. RX controle pendente.',
      },
    ],
  },
]

PASSAGENS_PLANTAO.push({
  id: 'pp-002', categoria: 'medica', setor: 'UTI Geral', turno: 'N', data: '2026-09-24', entreguePor: 'Dr. Fernando Aquino', recebidoPor: 'Dra. Camila Ferraz', recebidoEm: '2026-09-25T07:05:00',
  itens: [],
  itensMedicos: [{
    pacienteId: 'pac-001', gravidade: 'observacao',
    resumo: 'PAC (J18.9) + DM2 descompensada. D5 de ceftriaxona. Em melhora clínica, O2 2 L/min.',
    acoes: [{ texto: 'Checar RX de controle', feita: true }, { texto: 'Ajustar insulina basal se glicemias > 200', feita: false }],
    contingencia: 'Se SpO2 < 90% ou FR > 28: gasometria, aumentar O2 e reavaliar VNI.',
    sintese: 'Recebido e entendido — pendente ajuste de insulina.',
  }],
})

export const ORDENS_HIGIENIZACAO: OrdemHigienizacao[] = [
  { id: 'oh-001', leitoId: 'leito-uti-04', tipo: 'terminal', abertaEm: `${HOJE}T06:40:00`, iniciadaEm: `${HOJE}T07:05:00`, responsavel: 'Equipe Higienização — Marta' },
  { id: 'oh-002', leitoId: 'leito-cm-13', tipo: 'concorrente', abertaEm: `${HOJE}T09:15:00` },
  { id: 'oh-003', leitoId: 'leito-cm-11', tipo: 'terminal', abertaEm: `${HOJE}T05:00:00`, iniciadaEm: `${HOJE}T05:20:00`, concluidaEm: `${HOJE}T06:35:00`, responsavel: 'Equipe Higienização — Jorge' },
]
