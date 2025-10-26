import { Component, OnInit, OnDestroy, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { ImageProcessingService, ImageProcessingOptions, ProcessedImageResult } from '../../services/image-processing.service';

interface UploadedImage {
  file: File;
  element: HTMLImageElement;
  originalDataUrl: string;
  originalWidth: number;
  originalHeight: number;
  originalSize: number;
}

@Component({
  selector: 'app-image-formatter',
  standalone: true,
  imports: [CommonModule, ReactiveFormsModule],
  templateUrl: './image-formatter.component.html',
  styleUrls: ['./image-formatter.component.css']
})
export class ImageFormatterComponent implements OnInit, OnDestroy {
  // Signals for reactive state management
  uploadedImage = signal<UploadedImage | null>(null);
  processedImage = signal<ProcessedImageResult | null>(null);
  isProcessing = signal(false);
  isDragOver = signal(false);
  errorMessage = signal<string | null>(null);
  successMessage = signal<string | null>(null);

  // Form for image processing options
  imageForm!: FormGroup;

  // Computed values
  hasImage = computed(() => this.uploadedImage() !== null);
  canProcess = computed(() => this.hasImage() && this.imageForm?.valid);
  canDownload = computed(() => this.processedImage() !== null);

  // Available format options
  formatOptions = [
    { value: 'png', label: 'PNG', description: 'Best for images with transparency' },
    { value: 'jpeg', label: 'JPEG', description: 'Best for photos, smaller file size' },
    { value: 'webp', label: 'WebP', description: 'Modern format, excellent compression' }
  ];

  constructor(
    private fb: FormBuilder,
    private imageProcessingService: ImageProcessingService
  ) {}

  ngOnInit(): void {
    this.initializeForm();
  }

  ngOnDestroy(): void {
    // Clean up any object URLs
    const uploaded = this.uploadedImage();
    if (uploaded) {
      URL.revokeObjectURL(uploaded.originalDataUrl);
    }
  }

  /**
   * Initialize the reactive form with validation
   */
  private initializeForm(): void {
    this.imageForm = this.fb.group({
      width: [null, [Validators.min(1), Validators.max(5000)]],
      height: [null, [Validators.min(1), Validators.max(5000)]],
      format: ['png', Validators.required],
      quality: [90, [Validators.min(10), Validators.max(100)]],
      maintainAspectRatio: [true]
    });

    // Watch for aspect ratio changes
    this.imageForm.get('maintainAspectRatio')?.valueChanges.subscribe(maintain => {
      if (maintain && this.uploadedImage()) {
        this.updateDimensionsWithAspectRatio();
      }
    });

    // Watch for width changes when aspect ratio is maintained
    this.imageForm.get('width')?.valueChanges.subscribe(width => {
      if (this.imageForm.get('maintainAspectRatio')?.value && this.uploadedImage() && width) {
        this.updateHeightFromWidth(width);
      }
    });

    // Watch for height changes when aspect ratio is maintained
    this.imageForm.get('height')?.valueChanges.subscribe(height => {
      if (this.imageForm.get('maintainAspectRatio')?.value && this.uploadedImage() && height) {
        this.updateWidthFromHeight(height);
      }
    });
  }

  /**
   * Handle file drop event
   */
  onDrop(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
    
    const files = event.dataTransfer?.files;
    if (files && files.length > 0) {
      this.handleFileUpload(files[0]);
    }
  }

  /**
   * Handle drag over event
   */
  onDragOver(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(true);
  }

  /**
   * Handle drag leave event
   */
  onDragLeave(event: DragEvent): void {
    event.preventDefault();
    this.isDragOver.set(false);
  }

  /**
   * Handle file input change
   */
  onFileSelected(event: Event): void {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.handleFileUpload(input.files[0]);
    }
  }

  /**
   * Process the uploaded file
   */
  private async handleFileUpload(file: File): Promise<void> {
    this.clearMessages();

    // Validate file
    const validation = this.imageProcessingService.validateFile(file);
    if (!validation.isValid) {
      this.errorMessage.set(validation.error || 'Invalid file');
      return;
    }

    try {
      // Load the image
      const imageElement = await this.imageProcessingService.loadImage(file);
      
      // Create uploaded image object
      const uploadedImage: UploadedImage = {
        file,
        element: imageElement,
        originalDataUrl: URL.createObjectURL(file),
        originalWidth: imageElement.naturalWidth,
        originalHeight: imageElement.naturalHeight,
        originalSize: file.size
      };

      this.uploadedImage.set(uploadedImage);
      
      // Update form with original dimensions
      this.imageForm.patchValue({
        width: imageElement.naturalWidth,
        height: imageElement.naturalHeight
      });

      // Clear any processed image
      this.processedImage.set(null);
      
      this.successMessage.set('Image uploaded successfully!');
    } catch (error) {
      this.errorMessage.set('Failed to load image. Please try again.');
      console.error('Image upload error:', error);
    }
  }

  /**
   * Process the image with current form values
   */
  async processImage(): Promise<void> {
    const uploaded = this.uploadedImage();
    if (!uploaded || !this.imageForm.valid) {
      return;
    }

    this.isProcessing.set(true);
    this.clearMessages();

    try {
      const formValue = this.imageForm.value;
      const options: ImageProcessingOptions = {
        width: formValue.width || undefined,
        height: formValue.height || undefined,
        format: formValue.format,
        quality: formValue.quality / 100, // Convert percentage to decimal
        maintainAspectRatio: formValue.maintainAspectRatio
      };

      const result = await this.imageProcessingService.processImage(uploaded.element, options);
      this.processedImage.set(result);
      this.successMessage.set('Image processed successfully!');
    } catch (error) {
      this.errorMessage.set('Failed to process image. Please try again.');
      console.error('Image processing error:', error);
    } finally {
      this.isProcessing.set(false);
    }
  }

  /**
   * Download the processed image
   */
  downloadImage(): void {
    const processed = this.processedImage();
    const uploaded = this.uploadedImage();
    
    if (!processed || !uploaded) {
      return;
    }

    const format = this.imageForm.get('format')?.value;
    const filename = this.imageProcessingService.generateFilename(uploaded.file.name, {
      width: this.imageForm.get('width')?.value,
      height: this.imageForm.get('height')?.value,
      format
    });

    this.imageProcessingService.downloadImage(processed.blob, filename, format);
    this.successMessage.set('Image downloaded successfully!');
  }

  /**
   * Reset the component to initial state
   */
  resetImage(): void {
    const uploaded = this.uploadedImage();
    if (uploaded) {
      URL.revokeObjectURL(uploaded.originalDataUrl);
    }
    
    this.uploadedImage.set(null);
    this.processedImage.set(null);
    this.clearMessages();
    this.imageForm.reset({
      format: 'png',
      quality: 90,
      maintainAspectRatio: true
    });
  }

  /**
   * Update height based on width while maintaining aspect ratio
   */
  private updateHeightFromWidth(width: number): void {
    const uploaded = this.uploadedImage();
    if (!uploaded) return;

    const aspectRatio = uploaded.originalWidth / uploaded.originalHeight;
    const newHeight = Math.round(width / aspectRatio);
    
    this.imageForm.get('height')?.setValue(newHeight, { emitEvent: false });
  }

  /**
   * Update width based on height while maintaining aspect ratio
   */
  private updateWidthFromHeight(height: number): void {
    const uploaded = this.uploadedImage();
    if (!uploaded) return;

    const aspectRatio = uploaded.originalWidth / uploaded.originalHeight;
    const newWidth = Math.round(height * aspectRatio);
    
    this.imageForm.get('width')?.setValue(newWidth, { emitEvent: false });
  }

  /**
   * Update dimensions to maintain aspect ratio
   */
  private updateDimensionsWithAspectRatio(): void {
    const uploaded = this.uploadedImage();
    if (!uploaded) return;

    const currentWidth = this.imageForm.get('width')?.value;
    if (currentWidth) {
      this.updateHeightFromWidth(currentWidth);
    }
  }

  /**
   * Clear all messages
   */
  private clearMessages(): void {
    this.errorMessage.set(null);
    this.successMessage.set(null);
  }

  /**
   * Get formatted file size
   */
  getFormattedSize(bytes: number): string {
    return this.imageProcessingService.formatFileSize(bytes);
  }

  /**
   * Get form control error message
   */
  getFieldError(fieldName: string): string | null {
    const field = this.imageForm.get(fieldName);
    if (field?.errors && field.touched) {
      if (field.errors['required']) return `${fieldName} is required`;
      if (field.errors['min']) return `${fieldName} must be at least ${field.errors['min'].min}`;
      if (field.errors['max']) return `${fieldName} must be at most ${field.errors['max'].max}`;
    }
    return null;
  }
}