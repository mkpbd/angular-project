import { Component, EventEmitter, Input, OnInit, Output } from '@angular/core'
import { CommonModule } from '@angular/common'
import { MatButtonModule } from '@angular/material/button'
import { Observable } from 'rxjs'
import { Medication, MedicationActionType } from '../../models/medication.models'
import { MedicationStoreService } from '../../state/medication-store.service'

@Component({
  selector: 'app-medication-list',
  templateUrl: './medication-list.component.html',
  styleUrls: ['./medication-list.component.scss'],
  standalone: true,
  imports: [CommonModule, MatButtonModule]
})
export class MedicationListComponent implements OnInit {
  @Input() medications: Medication[] | null = null
  @Output() medicationAction = new EventEmitter<{ type: MedicationActionType; medication?: Medication }>()
  meds$: Observable<Medication[]>

  constructor(private store: MedicationStoreService) {
    this.meds$ = this.store.medications$
  }

  ngOnInit(): void {}

  onAction(type: MedicationActionType, medication?: Medication): void {
    this.medicationAction.emit({ type, medication })
  }

  riskClass(m: Medication): string {
    if (m.riskTag === 'High') return 'risk-high'
    if (m.otc || m.riskTag === 'Low') return 'risk-low'
    return 'risk-moderate'
  }
}