import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable } from 'rxjs';
import jsPDF from 'jspdf';
import { PDFDocument, rgb } from 'pdf-lib';
import * as mammoth from 'mammoth';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';

import {
  SupportedFileType,
  FileValidationResult,
  ConversionResult,
  ConversionError,
  ConversionOptions,
  FileInfo,
  ConversionProgress,
  IPdfConverterService,
  PdfConverterConfig,
  PerformanceMetrics
} from '../interfaces/pdf-converter.interfaces';

@Injectable({
  providedIn: 'root'
})
export class PdfConverterService implements IPdfConverterService {
  private readonly config: PdfConverterConfig = {
    maxFileSize: 50 * 1024 * 1024, // 50MB
    allowedTypes: ['docx', 'xlsx', 'jpg', 'jpeg', 'png','epub'],
    defaultOptions: {
      quality: 0.8,
      pageSize: 'A4',
      orientation: 'portrait',
      margin: { top: 20, right: 20, bottom: 20, left: 20 }
    },
    enableProgressTracking: true
  };

  private progressSubject = new BehaviorSubject<ConversionProgress | null>(null);
  public progress$: Observable<ConversionProgress | null> = this.progressSubject.asObservable();

  constructor() {}

  /**
   * Validates if a file is supported for conversion
   */
  validateFile(file: File): FileValidationResult {
    // Check file size
    if (file.size > this.config.maxFileSize) {
      return {
        isValid: false,
        errorMessage: `File size exceeds maximum limit of ${this.formatFileSize(this.config.maxFileSize)}`
      };
    }

    // Check file type
    const fileExtension = this.getFileExtension(file.name).toLowerCase();
    const fileType = fileExtension as SupportedFileType;

    if (!this.config.allowedTypes.includes(fileType)) {
      return {
        isValid: false,
        errorMessage: `File type '${fileExtension}' is not supported. Supported types: ${this.config.allowedTypes.join(', ')}`
      };
    }

    // Additional MIME type validation
    const expectedMimeTypes: Record<SupportedFileType, string[]> = {
      'docx': ['application/vnd.openxmlformats-officedocument.wordprocessingml.document'],
      'xlsx': ['application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'],
      'jpg': ['image/jpeg'],
      'jpeg': ['image/jpeg'],
      'png': ['image/png'],
      'epub': ['application/epub+zip']
    };

    const allowedMimeTypes = expectedMimeTypes[fileType];
    if (allowedMimeTypes && !allowedMimeTypes.includes(file.type)) {
      return {
        isValid: false,
        errorMessage: `Invalid file format. Expected ${fileType.toUpperCase()} file.`
      };
    }

    return {
      isValid: true,
      fileType
    };
  }

  /**
   * Main conversion method that routes to specific converters
   */
  async convertToPdf(fileInfo: FileInfo, options?: ConversionOptions): Promise<ConversionResult> {
    const startTime = performance.now();
    const conversionOptions = { ...this.config.defaultOptions, ...options };

    try {
      this.updateProgress('Initializing conversion...', 0);

      let result: ConversionResult;

      switch (fileInfo.fileType) {
        case 'docx':
          result = await this.convertDocxToPdf(fileInfo.file, conversionOptions);
          break;
        case 'xlsx':
          result = await this.convertXlsxToPdf(fileInfo.file, conversionOptions);
          break;
        case 'jpg':
        case 'jpeg':
        case 'png':
          result = await this.convertImageToPdf(fileInfo.file, conversionOptions);
          break;
        default:
          throw new Error(`Unsupported file type: ${fileInfo.fileType}`);
      }

      const endTime = performance.now();
      result.processingTime = endTime - startTime;

      this.updateProgress('Conversion completed', 100);
      this.clearProgress();

      return result;
    } catch (error) {
      const conversionError: ConversionError = {
        code: 'CONVERSION_FAILED',
        message: error instanceof Error ? error.message : 'Unknown conversion error',
        details: error instanceof Error ? error.stack : undefined,
        timestamp: new Date()
      };

      this.clearProgress();

      return {
        success: false,
        fileName: fileInfo.name.replace(/\.[^/.]+$/, '.pdf'),
        error: conversionError,
        processingTime: performance.now() - startTime
      };
    }
  }

  /**
   * Convert DOCX files to PDF
   */
  async convertDocxToPdf(file: File, options?: ConversionOptions): Promise<ConversionResult> {
    try {
      this.updateProgress('Reading DOCX file...', 20);

      const arrayBuffer = await file.arrayBuffer();
      const result = await mammoth.extractRawText({ arrayBuffer });

      this.updateProgress('Converting text to PDF...', 60);

      const pdf = new jsPDF({
        orientation: options?.orientation || 'portrait',
        unit: 'mm',
        format: options?.pageSize || 'a4'
      });

      // Set margins
      const margin = options?.margin || { top: 20, right: 20, bottom: 20, left: 20 };
      const pageWidth = pdf.internal.pageSize.getWidth();
      const pageHeight = pdf.internal.pageSize.getHeight();
      const textWidth = pageWidth - margin.left - margin.right;

      // Add metadata
      if (options?.metadata) {
        pdf.setProperties({
          title: options.metadata.title || file.name,
          author: options.metadata.author || '',
          subject: options.metadata.subject || '',
          keywords: options.metadata.keywords || ''
        });
      }

      // Split text into lines and pages
      const lines = pdf.splitTextToSize(result.value, textWidth);
      const lineHeight = 7;
      let currentY = margin.top;

      for (let i = 0; i < lines.length; i++) {
        if (currentY + lineHeight > pageHeight - margin.bottom) {
          pdf.addPage();
          currentY = margin.top;
        }
        pdf.text(lines[i], margin.left, currentY);
        currentY += lineHeight;
      }

      this.updateProgress('Generating PDF...', 90);

      const pdfBlob = pdf.output('blob');
      const fileName = file.name.replace(/\.[^/.]+$/, '.pdf');

      return {
        success: true,
        pdfBlob,
        fileName,
        fileSize: pdfBlob.size
      };
    } catch (error) {
      throw new Error(`DOCX conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Convert XLSX files to PDF
   */
  async convertXlsxToPdf(file: File, options?: ConversionOptions): Promise<ConversionResult> {
    try {
      this.updateProgress('Reading Excel file...', 20);

      const arrayBuffer = await file.arrayBuffer();
      const workbook = XLSX.read(arrayBuffer, { type: 'array' });

      this.updateProgress('Converting spreadsheet to PDF...', 60);

      const pdf = new jsPDF({
        orientation: options?.orientation || 'landscape',
        unit: 'mm',
        format: options?.pageSize || 'a4'
      });

      const margin = options?.margin || { top: 15, right: 15, bottom: 15, left: 15 };
      let currentY = margin.top;

      // Add metadata
      if (options?.metadata) {
        pdf.setProperties({
          title: options.metadata.title || file.name,
          author: options.metadata.author || '',
          subject: options.metadata.subject || '',
          keywords: options.metadata.keywords || ''
        });
      }

      // Process each worksheet
      workbook.SheetNames.forEach((sheetName, sheetIndex) => {
        if (sheetIndex > 0) {
          pdf.addPage();
          currentY = margin.top;
        }

        // Add sheet title
        pdf.setFontSize(14);
        pdf.setFont('helvetica', 'bold');
        pdf.text(`Sheet: ${sheetName}`, margin.left, currentY);
        currentY += 10;

        const worksheet = workbook.Sheets[sheetName];
        const jsonData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });

        pdf.setFontSize(10);
        pdf.setFont('helvetica', 'normal');

        // Convert data to table format
        (jsonData as any[][]).forEach((row: any[], rowIndex) => {
          if (currentY > pdf.internal.pageSize.getHeight() - margin.bottom) {
            pdf.addPage();
            currentY = margin.top;
          }

          const rowText = row.map(cell => String(cell || '')).join(' | ');
          const lines = pdf.splitTextToSize(rowText, pdf.internal.pageSize.getWidth() - margin.left - margin.right);

          lines.forEach((line: string) => {
            pdf.text(line, margin.left, currentY);
            currentY += 5;
          });
        });
      });

      this.updateProgress('Generating PDF...', 90);

      const pdfBlob = pdf.output('blob');
      const fileName = file.name.replace(/\.[^/.]+$/, '.pdf');

      return {
        success: true,
        pdfBlob,
        fileName,
        fileSize: pdfBlob.size
      };
    } catch (error) {
      throw new Error(`Excel conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Convert image files to PDF
   */
  async convertImageToPdf(file: File, options?: ConversionOptions): Promise<ConversionResult> {
    try {
      this.updateProgress('Loading image...', 20);

      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => {
          try {
            this.updateProgress('Converting image to PDF...', 60);

            const pdf = new jsPDF({
              orientation: options?.orientation || 'portrait',
              unit: 'mm',
              format: options?.pageSize || 'a4'
            });

            // Add metadata
            if (options?.metadata) {
              pdf.setProperties({
                title: options.metadata.title || file.name,
                author: options.metadata.author || '',
                subject: options.metadata.subject || '',
                keywords: options.metadata.keywords || ''
              });
            }

            const pageWidth = pdf.internal.pageSize.getWidth();
            const pageHeight = pdf.internal.pageSize.getHeight();
            const margin = options?.margin || { top: 10, right: 10, bottom: 10, left: 10 };

            const availableWidth = pageWidth - margin.left - margin.right;
            const availableHeight = pageHeight - margin.top - margin.bottom;

            // Calculate image dimensions to fit page
            let imgWidth = img.width;
            let imgHeight = img.height;
            const aspectRatio = imgWidth / imgHeight;

            if (imgWidth > availableWidth) {
              imgWidth = availableWidth;
              imgHeight = imgWidth / aspectRatio;
            }

            if (imgHeight > availableHeight) {
              imgHeight = availableHeight;
              imgWidth = imgHeight * aspectRatio;
            }

            // Center the image
            const x = margin.left + (availableWidth - imgWidth) / 2;
            const y = margin.top + (availableHeight - imgHeight) / 2;

            this.updateProgress('Adding image to PDF...', 80);

            pdf.addImage(
              img,
              file.type === 'image/jpeg' ? 'JPEG' : 'PNG',
              x,
              y,
              imgWidth,
              imgHeight,
              undefined,
              'FAST'
            );

            this.updateProgress('Generating PDF...', 90);

            const pdfBlob = pdf.output('blob');
            const fileName = file.name.replace(/\.[^/.]+$/, '.pdf');

            resolve({
              success: true,
              pdfBlob,
              fileName,
              fileSize: pdfBlob.size
            });
          } catch (error) {
            reject(new Error(`Image processing failed: ${error instanceof Error ? error.message : 'Unknown error'}`));
          }
        };

        img.onerror = () => {
          reject(new Error('Failed to load image'));
        };

        img.src = URL.createObjectURL(file);
      });
    } catch (error) {
      throw new Error(`Image conversion failed: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Download the generated PDF
   */
  downloadPdf(blob: Blob, fileName: string): void {
    try {
      saveAs(blob, fileName);
    } catch (error) {
      console.error('Download failed:', error);
      // Fallback download method
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    }
  }

  /**
   * Get file extension from filename
   */
  private getFileExtension(fileName: string): string {
    return fileName.split('.').pop() || '';
  }

  /**
   * Format file size for display
   */
  private formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Update conversion progress
   */
  private updateProgress(message: string, percentage: number): void {
    if (this.config.enableProgressTracking) {
      this.progressSubject.next({
        stage: 'converting',
        percentage,
        message
      });
    }
  }

  /**
   * Clear progress tracking
   */
  private clearProgress(): void {
    setTimeout(() => {
      this.progressSubject.next(null);
    }, 1000);
  }

  /**
   * Get service configuration
   */
  getConfig(): PdfConverterConfig {
    return { ...this.config };
  }

  /**
   * Update service configuration
   */
  updateConfig(newConfig: Partial<PdfConverterConfig>): void {
    Object.assign(this.config, newConfig);
  }
}
