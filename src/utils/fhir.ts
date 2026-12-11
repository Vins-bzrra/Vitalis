import type { Atendimento, Paciente } from '@/types'

// Exportação FHIR R4 simplificada (Bundle "document"), no espírito dos perfis
// BR-Core / RNDS. Não valida contra os StructureDefinitions oficiais — serve
// para demonstrar o mapeamento dos dados do prontuário.
type Recurso = Record<string, unknown> & { resourceType: string; id: string }

export function pacienteParaFhir(p: Paciente): Recurso {
  return {
    resourceType: 'Patient', id: p.id,
    meta: { profile: ['http://www.saude.gov.br/fhir/r4/StructureDefinition/BRIndividuo-1.0'] },
    identifier: [
      { system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cns', value: p.cartaoSus },
      { system: 'http://rnds.saude.gov.br/fhir/r4/NamingSystem/cpf', value: p.cpf.replace(/\D/g, '') },
    ],
    name: [{ use: 'official', text: p.nome }, ...(p.nomeSocial ? [{ use: 'usual', text: p.nomeSocial }] : [])],
    gender: p.sexo === 'Masculino' ? 'male' : p.sexo === 'Feminino' ? 'female' : 'other',
    birthDate: p.dataNascimento,
    telecom: [{ system: 'phone', value: p.telefone }],
    address: [{ text: p.endereco }],
    ...(p.obito ? { deceasedDateTime: `${p.obito.data}T${p.obito.hora}:00-03:00` } : {}),
  }
}

export function gerarBundleFhir(p: Paciente, a: Atendimento | null): Recurso {
  const ref = { reference: `Patient/${p.id}` }
  const recursos: Recurso[] = [pacienteParaFhir(p)]
  p.resumoClinico.alergias.forEach((al) => recursos.push({
    resourceType: 'AllergyIntolerance', id: al.id, patient: ref,
    code: { text: al.substancia }, criticality: al.gravidade === 'grave' ? 'high' : 'low',
    reaction: [{ description: al.reacao }],
  }))
  p.resumoClinico.comorbidades.forEach((c, i) => recursos.push({
    resourceType: 'Condition', id: `cond-${i}`, subject: ref, code: { text: c.nome },
    clinicalStatus: { coding: [{ code: 'active' }] },
  }))
  if (a) {
    recursos.push({ resourceType: 'Encounter', id: a.id, status: a.status === 'alta_realizada' || a.status === 'obito' ? 'finished' : 'in-progress', subject: ref, period: { start: a.dataEntrada }, reasonCode: [{ text: a.motivoEntrada }] })
    a.triagens.forEach((t) => {
      const v = t.vitais
      const obs = (codigo: string, nome: string, valor: number | undefined, unidade: string) => valor === undefined ? null : ({
        resourceType: 'Observation', id: `${t.id}-${codigo}`, status: 'final', subject: ref, encounter: { reference: `Encounter/${a.id}` },
        code: { coding: [{ system: 'http://loinc.org', code: codigo, display: nome }] }, effectiveDateTime: `${t.data}T${t.hora}:00-03:00`,
        valueQuantity: { value: valor, unit: unidade },
      })
      ;[obs('8867-4', 'Frequência cardíaca', v.frequenciaCardiaca, '/min'), obs('9279-1', 'Frequência respiratória', v.frequenciaRespiratoria, '/min'),
        obs('8310-5', 'Temperatura', v.temperatura, 'Cel'), obs('59408-5', 'SpO2', v.saturacao, '%')]
        .forEach((o) => o && recursos.push(o as Recurso))
    })
    a.prescricoes.flatMap((pr) => pr.itens.map((i) => ({ pr, i }))).forEach(({ pr, i }) => recursos.push({
      resourceType: 'MedicationRequest', id: i.id, status: pr.status === 'ativa' ? 'active' : 'completed', intent: 'order', subject: ref,
      medicationCodeableConcept: { text: i.medicamento }, authoredOn: pr.data, requester: { display: pr.profissional },
      dosageInstruction: [{ text: `${i.dose} ${i.via} ${i.frequencia}` }],
    }))
    a.exames.forEach((e) => recursos.push({
      resourceType: 'DiagnosticReport', id: e.id, status: e.resultados?.length || e.laudo ? 'final' : 'registered', subject: ref,
      code: { text: e.nome }, conclusion: e.laudo,
    }))
  }
  return {
    resourceType: 'Bundle', id: `bundle-${p.id}`, type: 'document', timestamp: new Date().toISOString(),
    entry: recursos.map((r) => ({ fullUrl: `urn:uuid:${r.id}`, resource: r })),
  }
}

export function baixarJson(nome: string, dados: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(dados, null, 2)], { type: 'application/fhir+json' }))
  const a = document.createElement('a'); a.href = url; a.download = nome; a.click(); URL.revokeObjectURL(url)
}
