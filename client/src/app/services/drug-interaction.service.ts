import { Injectable } from '@angular/core'
import { Observable, of } from 'rxjs'
import { Drug, InteractionResult, Medication } from '../models/medication.models'

@Injectable({ providedIn: 'root' })
export class DrugInteractionService {
  checkInteractions(drug: Drug, currentMeds: Medication[]): Observable<InteractionResult[]> {
    if (!drug) return of([])
    const severe = currentMeds.some(m => m.name.toLowerCase() === 'warfarin' && drug.name.toLowerCase() === 'lisinopril')
    if (severe) return of([{ severity: 'severe', message: 'Severe interaction detected with Warfarin.' }])
    return of([])
  }
}