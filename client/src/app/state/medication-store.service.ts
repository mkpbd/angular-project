import { Injectable } from '@angular/core'
import { BehaviorSubject } from 'rxjs'
import { Medication } from '../models/medication.models'

@Injectable({ providedIn: 'root' })
export class MedicationStoreService {
  private readonly medsSubject = new BehaviorSubject<Medication[]>([])
  readonly medications$ = this.medsSubject.asObservable()

  get value(): Medication[] {
    return this.medsSubject.value
  }

  setMedications(meds: Medication[]): void {
    this.medsSubject.next(meds)
  }

  addMedication(med: Medication): void {
    this.medsSubject.next([...this.medsSubject.value, med])
  }

  updateMedication(updated: Medication): void {
    this.medsSubject.next(
      this.medsSubject.value.map(m => (m.id === updated.id ? updated : m))
    )
  }

  removeMedication(id: string): void {
    this.medsSubject.next(this.medsSubject.value.filter(m => m.id !== id))
  }
}