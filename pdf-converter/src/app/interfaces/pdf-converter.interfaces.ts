/**
 * Supported file types for PDF conversion
 */
export type SupportedFileType = 'docx' | 'xlsx' | 'jpg' | 'jpeg' | 'png' | 'epub';

/**
 * Conversion status enumeration
 */
export enum ConversionStatus {
  IDLE = 'idle',
  UPLOADING = 'uploading',
  PROCESSING = 'processing',
  COMPLETED = 'completed',
  ERROR = 'error'
}

/**
 * File validation result interface
 */
export interface FileValidationResult {
  isValid: boolean;
  errorMessage?: string;
  fileType?: SupportedFileType;
}

/**
 * Upload progress interface
 */
export interface UploadProgress {
  loaded: number;
  total: number;
  percentage: number;
}

/**
 * Conversion progress interface
 */
export interface ConversionProgress {
  stage: string;
  percentage: number;
  message: string;
}

/**
 * File information interface
 */
export interface FileInfo {
  id: string;
  name: string;
  size: number;
  type: string;
  lastModified: number;
  fileType: SupportedFileType;
  file: File;
}

/**
 * Conversion options interface
 */
export interface ConversionOptions {
  quality?: number; // For image compression (0-1)
  pageSize?: 'A4' | 'A3' | 'Letter' | 'Legal';
  orientation?: 'portrait' | 'landscape';
  margin?: {
    top: number;
    right: number;
    bottom: number;
    left: number;
  };
  metadata?: {
    title?: string;
    author?: string;
    subject?: string;
    keywords?: string;
  };
}

/**
 * Conversion result interface
 */
export interface ConversionResult {
  success: boolean;
  pdfBlob?: Blob;
  fileName: string;
  fileSize?: number;
  error?: ConversionError;
  processingTime?: number;
}

/**
 * Conversion error interface
 */
export interface ConversionError {
  code: string;
  message: string;
  details?: string;
  timestamp: Date;
}

/**
 * PDF converter service configuration
 */
export interface PdfConverterConfig {
  maxFileSize: number; // in bytes
  allowedTypes: SupportedFileType[];
  defaultOptions: ConversionOptions;
  enableProgressTracking: boolean;
}

/**
 * Drag and drop event data
 */
export interface DragDropData {
  files: FileList;
  isValid: boolean;
  rejectedFiles?: File[];
}

/**
 * Component state interface
 */
export interface PdfConverterState {
  files: FileInfo[];
  status: ConversionStatus;
  progress: ConversionProgress | null;
  results: ConversionResult[];
  errors: ConversionError[];
  isDragOver: boolean;
}

/**
 * Service method contracts
 */
export interface IPdfConverterService {
  validateFile(file: File): FileValidationResult;
  convertToPdf(file: FileInfo, options?: ConversionOptions): Promise<ConversionResult>;
  convertDocxToPdf(file: File, options?: ConversionOptions): Promise<ConversionResult>;
  convertXlsxToPdf(file: File, options?: ConversionOptions): Promise<ConversionResult>;
  convertImageToPdf(file: File, options?: ConversionOptions): Promise<ConversionResult>;
  downloadPdf(blob: Blob, fileName: string): void;
}

/**
 * Component method contracts
 */
export interface IPdfConverterComponent {
  onFileSelected(event: Event): void;
  onFilesDropped(files: FileList): void;
  onDragOver(event: DragEvent): void;
  onDragLeave(event: DragEvent): void;
  convertFile(fileInfo: FileInfo): Promise<void>;
  downloadResult(result: ConversionResult): void;
  removeFile(fileId: string): void;
  clearAll(): void;
}

/**
 * Accessibility features interface
 */
export interface AccessibilityFeatures {
  announceStatus: (message: string) => void;
  announceProgress: (progress: ConversionProgress) => void;
  announceError: (error: ConversionError) => void;
  announceSuccess: (fileName: string) => void;
}

/**
 * Performance metrics interface
 */
export interface PerformanceMetrics {
  conversionStartTime: number;
  conversionEndTime: number;
  fileSize: number;
  processingTime: number;
  memoryUsage?: number;
}
