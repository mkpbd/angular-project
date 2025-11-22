export interface Medication {
  id: string
  name: string
  dosage?: string
  frequency?: string
  otc?: boolean
  riskTag?: 'Low' | 'Moderate' | 'High'
  requiresPrescriptiveAuthority?: boolean
}

export interface Drug {
  ndc: string
  name: string
  highRisk?: boolean
}

export type MedicationActionType = 'continue' | 'modify' | 'discontinue' | 'new'

export interface PrescriptionAction {
  type: MedicationActionType
  medication?: Medication
  selectedDrug?: Drug
  dosage?: string
  frequency?: string
  rationale: string
  requiresPrescriptiveAuthority: boolean
  patientResources?: {
    printEducationSheet: boolean
    sendErxToPharmacy: boolean
  }
}

export interface InteractionResult {
  severity: 'minor' | 'moderate' | 'severe'
  message: string
}

export interface Decision {
  risk: 'Low' | 'Moderate' | 'High'
  summary: string
}

export interface SaveResult {
  success: boolean
  id?: string
  summary: string
}