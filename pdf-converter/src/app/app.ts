import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { PdfConverterComponent } from './components/pdf-converter/pdf-converter';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, PdfConverterComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('pdf-converter');
}
