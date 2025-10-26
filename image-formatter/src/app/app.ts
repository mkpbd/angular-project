import { Component, signal } from '@angular/core';
import { RouterOutlet } from '@angular/router';
import { ImageFormatterComponent } from './components/image-formatter/image-formatter.component';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, ImageFormatterComponent],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {
  protected readonly title = signal('image-formatter');
}
