import { Component, OnInit, OnDestroy, signal, computed, inject } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Subject, takeUntil } from 'rxjs';

import { PdfConverterService } from '../../services/pdf-converter.service';
import {
  FileInfo,
  ConversionResult,
  ConversionProgress,
  ConversionStatus,
  PdfConverterState,
  DragDropData,
  ConversionOptions,
  IPdfConverterComponent,
  AccessibilityFeatures
} from '../../interfaces/pdf-converter.interfaces';

@Component({
  selector: 'app-pdf-converter',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pdf-converter.html',
  styleUrl: './pdf-converter.css'
})
export class PdfConverterComponent implements OnInit, OnDestroy, IPdfConverterComponent {
  private readonly pdfService = inject(PdfConverterService);
  private readonly destroy$ = new Subject<void>();

  // Component state using signals
  files = signal<FileInfo[]>([]);
  status = signal<ConversionStatus>(ConversionStatus.IDLE);
  progress = signal<ConversionProgress | null>(null);
  results = signal<ConversionResult[]>([]);
  errors = signal<string[]>([]);
  isDragOver = signal<boolean>(false);

  // Conversion options
  conversionOptions = signal<ConversionOptions>({
    quality: 0.8,
    pageSize: 'A4',
    orientation: 'portrait',
    margin: { top: 20, right: 20, bottom: 20, left: 20 }
  });

  // Computed properties
  hasFiles = computed(() => this.files().length > 0);
  isProcessing = computed(() => this.status() === ConversionStatus.PROCESSING);
  canConvert = computed(() => this.hasFiles() && !this.isProcessing());
  hasResults = computed(() => this.results().length > 0);
  hasErrors = computed(() => this.errors().length > 0);

  // Accessibility features
  private accessibility: AccessibilityFeatures = {
    announceStatus: (message: string) => this.announceToScreenReader(message),
    announceProgress: (progress: ConversionProgress) =>
      this.announceToScreenReader(`${progress.message} - ${progress.percentage}% complete`),
    announceError: (error: any) => this.announceToScreenReader(`Error: ${error.message}`),
    announceSuccess: (fileName: string) => this.announceToScreenReader(`Successfully converted ${fileName}`)
  };

  ngOnInit(): void {
    // Subscribe to conversion progress
    this.pdfService.progress$
      .pipe(takeUntil(this.destroy$))
      .subscribe(progress => {
        this.progress.set(progress);
        if (progress) {
          this.accessibility.announceProgress(progress);
        }
      });
  }

  ngOnDestroy(): void {
    this.destroy$.next();
    this.destroy$.complete();
  }

  /**
   * Handle file selection from input
   */
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.processSelectedFiles(input.files);
    }
  }

  /**
   * Handle files dropped in drag area
   */
  onFilesDropped(files: FileList): void {
    this.isDragOver.set(false);
    this.processSelectedFiles(files);
  }

  /**
   * Handle drag over event
   */
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(true);
  }

  /**
   * Handle drag leave event
   */
  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
  }

  /**
   * Handle drop event
   */
  onDrop(event: DragEvent): void {
    event.preventDefault();
    event.stopPropagation();

    if (event.dataTransfer?.files) {
      this.onFilesDropped(event.dataTransfer.files);
    }
  }

  /**
   * Process selected files and validate them
   */
  private processSelectedFiles(fileList: FileList): void {
    const newFiles: FileInfo[] = [];
    const newErrors: string[] = [];

    Array.from(fileList).forEach(file => {
      const validation = this.pdfService.validateFile(file);

      if (validation.isValid && validation.fileType) {
        const fileInfo: FileInfo = {
          id: this.generateFileId(),
          name: file.name,
          size: file.size,
          type: file.type,
          lastModified: file.lastModified,
          fileType: validation.fileType,
          file: file
        };
        newFiles.push(fileInfo);
      } else {
        newErrors.push(`${file.name}: ${validation.errorMessage}`);
      }
    });

    // Update state
    this.files.update(current => [...current, ...newFiles]);
    this.errors.update(current => [...current, ...newErrors]);

    // Announce results
    if (newFiles.length > 0) {
      this.accessibility.announceStatus(`Added ${newFiles.length} file(s) for conversion`);
    }
    if (newErrors.length > 0) {
      this.accessibility.announceStatus(`${newErrors.length} file(s) rejected due to validation errors`);
    }
  }

  /**
   * Convert a specific file
   */
  async convertFile(fileInfo: FileInfo): Promise<void> {
    this.status.set(ConversionStatus.PROCESSING);

    try {
      const result = await this.pdfService.convertToPdf(fileInfo, this.conversionOptions());

      this.results.update(current => [...current, result]);

      if (result.success) {
        this.accessibility.announceSuccess(result.fileName);
      } else {
        this.errors.update(current => [...current, `Conversion failed for ${fileInfo.name}: ${result.error?.message}`]);
        if (result.error) {
          this.accessibility.announceError(result.error);
        }
      }
    } catch (error) {
      const errorMessage = `Failed to convert ${fileInfo.name}: ${error instanceof Error ? error.message : 'Unknown error'}`;
      this.errors.update(current => [...current, errorMessage]);
      this.accessibility.announceError({
        message: errorMessage,
        code: 'CONVERSION_ERROR',
        timestamp: new Date()
      });
    } finally {
      this.status.set(ConversionStatus.IDLE);
    }
  }

  /**
   * Convert all files
   */
  async convertAllFiles(): Promise<void> {
    if (!this.canConvert()) return;

    this.status.set(ConversionStatus.PROCESSING);
    this.clearErrors();

    for (const fileInfo of this.files()) {
      await this.convertFile(fileInfo);
    }
  }

  /**
   * Download a conversion result
   */
  downloadResult(result: ConversionResult): void {
    if (result.success && result.pdfBlob) {
      this.pdfService.downloadPdf(result.pdfBlob, result.fileName);
      this.accessibility.announceStatus(`Downloading ${result.fileName}`);
    }
  }

  /**
   * Remove a file from the list
   */
  removeFile(fileId: string): void {
    this.files.update(current => current.filter(f => f.id !== fileId));
    this.results.update(current => current.filter(r => {
      const originalFile = this.files().find(f => f.name.replace(/\.[^/.]+$/, '.pdf') === r.fileName);
      return originalFile?.id !== fileId;
    }));
    this.accessibility.announceStatus('File removed from conversion list');
  }

  /**
   * Clear all files and results
   */
  clearAll(): void {
    this.files.set([]);
    this.results.set([]);
    this.clearErrors();
    this.status.set(ConversionStatus.IDLE);
    this.accessibility.announceStatus('All files cleared');
  }

  /**
   * Clear error messages
   */
  clearErrors(): void {
    this.errors.set([]);
  }

  /**
   * Update conversion options
   */
  updateConversionOptions(options: Partial<ConversionOptions>): void {
    this.conversionOptions.update(current => ({ ...current, ...options }));
  }

  /**
   * Get file type icon class
   */
  getFileTypeIcon(fileType: string): string {
    return `file-icon ${fileType.toLowerCase()}`;
  }

  /**
   * Format file size for display
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Generate unique file ID
   */
  private generateFileId(): string {
    return `file_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  /**
   * Announce message to screen readers
   */
  private announceToScreenReader(message: string): void {
    const announcement = document.createElement('div');
    announcement.setAttribute('aria-live', 'polite');
    announcement.setAttribute('aria-atomic', 'true');
    announcement.className = 'sr-only';
    announcement.textContent = message;

    document.body.appendChild(announcement);

    setTimeout(() => {
      document.body.removeChild(announcement);
    }, 1000);
  }

  /**
   * Trigger file input click
   */
  triggerFileInput(): void {
    const fileInput = document.getElementById('fileInput') as HTMLInputElement;
    fileInput?.click();
  }
}
