import { Component, OnInit } from '@angular/core'
import { CommonModule } from '@angular/common'
import { Medication, MedicationActionType } from '../../models/medication.models'
import { MedicationStoreService } from '../../state/medication-store.service'
import { MedicationDataService } from '../../services/medication-data.service'

import { MatListModule } from '@angular/material/list'
import { MedicationListComponent } from '../medication-list/medication-list.component'

@Component({
  selector: 'app-patient-encounter',
  templateUrl: './patient-encounter.component.html',
  styleUrls: ['./patient-encounter.component.scss'],
  standalone: true,
  imports: [CommonModule, MatListModule, MedicationListComponent]
})
export class PatientEncounterComponent implements OnInit {
  summaries: string[] = []

  constructor(private store: MedicationStoreService, private medData: MedicationDataService) {}

  ngOnInit(): void {
    this.medData.fetchActiveMedications().subscribe(meds => this.store.setMedications(meds))
  }

  handleMedicationAction(event: { type: MedicationActionType; medication?: Medication }): void {
    const medName = event.medication?.name || 'New Medication'
    const summary = `Prescription Management: ${event.type === 'new' ? 'Initiated' : event.type === 'modify' ? 'Modified' : event.type === 'discontinue' ? 'Discontinued' : 'Continued'} ${medName}. (Moderate Risk).`
    this.summaries.unshift(summary)
  }
}