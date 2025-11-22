import { Injectable } from '@angular/core'
import { Decision } from '../models/medication.models'

@Injectable({ providedIn: 'root' })
export class CodingCalculationService {
  calculateRisk(decisions: Decision[]): 'Low' | 'Moderate' | 'High' {
    if (decisions.some(d => d.risk === 'High')) return 'High'
    if (decisions.some(d => d.risk === 'Moderate')) return 'Moderate'
    return 'Low'
  }
}