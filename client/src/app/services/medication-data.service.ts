import { Injectable } from '@angular/core'
import { Observable, of } from 'rxjs'
import { Drug, Medication, PrescriptionAction, SaveResult } from '../models/medication.models'

@Injectable({ providedIn: 'root' })
export class MedicationDataService {
  searchDrugs(query: string): Observable<Drug[]> {
    const sample: Drug[] = [
      { ndc: '0001', name: 'Lisinopril' },
      { ndc: '0002', name: 'Metformin' },
      { ndc: '0003', name: 'Warfarin', highRisk: true }
    ]
    return of(sample.filter(d => d.name.toLowerCase().includes(query.toLowerCase())))
  }

  savePrescription(action: PrescriptionAction): Observable<SaveResult> {
    const medName = action.selectedDrug?.name || action.medication?.name || ''
    const summaryBase =
      action.type === 'new'
        ? `Initiated ${medName} ${action.dosage || ''} ${action.frequency || ''}`
        : action.type === 'modify'
        ? `Modified ${medName} ${action.dosage || ''} ${action.frequency || ''}`
        : action.type === 'discontinue'
        ? `Discontinued ${medName}`
        : `Continued ${medName} ${action.dosage || ''} ${action.frequency || ''}`
    return of({ success: true, id: Date.now().toString(), summary: summaryBase.trim() })
  }

  fetchActiveMedications(): Observable<Medication[]> {
    return of([
      { id: 'm1', name: 'Metformin', dosage: '500 mg', frequency: 'BID', otc: false, riskTag: 'Low' },
      { id: 'm2', name: 'Vitamin D', dosage: '1000 IU', frequency: 'Daily', otc: true, riskTag: 'Low' },
      { id: 'm3', name: 'Warfarin', dosage: '5 mg', frequency: 'Daily', otc: false, riskTag: 'High' }
    ])
  }
}