import { Injectable } from '@angular/core'
import { Observable, of } from 'rxjs'
import { PrescriptionAction } from '../models/medication.models'

@Injectable({ providedIn: 'root' })
export class PharmacyIntegrationService {
  sendErx(prescription: PrescriptionAction): Observable<{ success: boolean; id?: string }> {
    return of({ success: true, id: `erx-${Date.now()}` })
  }
}