import { bootstrapApplication } from '@angular/platform-browser'
import { appConfig } from './app/app.config'
import { PatientEncounterComponent } from './app/components/patient-encounter/patient-encounter.component'

bootstrapApplication(PatientEncounterComponent, appConfig)
  .catch(err => console.error(err))
