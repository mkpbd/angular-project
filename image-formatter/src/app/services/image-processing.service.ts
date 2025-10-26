import { Injectable } from '@angular/core';

export interface ImageProcessingOptions {
  width?: number;
  height?: number;
  format: 'png' | 'jpeg' | 'webp';
  quality?: number;
  maintainAspectRatio?: boolean;
}

export interface ProcessedImageResult {
  blob: Blob;
  dataUrl: string;
  width: number;
  height: number;
  size: number;
}

@Injectable({
  providedIn: 'root'
})
export class ImageProcessingService {
  private readonly MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
  private readonly SUPPORTED_FORMATS = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

  constructor() { }

  /**
   * Validates if the uploaded file is a supported image format and within size limits
   */
  validateFile(file: File): { isValid: boolean; error?: string } {
    if (!this.SUPPORTED_FORMATS.includes(file.type)) {
      return {
        isValid: false,
        error: 'Unsupported file format. Please upload JPG, PNG, WEBP, or GIF images.'
      };
    }

    if (file.size > this.MAX_FILE_SIZE) {
      return {
        isValid: false,
        error: 'File size too large. Maximum allowed size is 10MB.'
      };
    }

    return { isValid: true };
  }

  /**
   * Loads an image file and returns it as an HTMLImageElement
   */
  loadImage(file: File): Promise<HTMLImageElement> {
    return new Promise((resolve, reject) => {
      const img = new Image();
      const url = URL.createObjectURL(file);

      img.onload = () => {
        URL.revokeObjectURL(url);
        resolve(img);
      };

      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error('Failed to load image'));
      };

      img.src = url;
    });
  }

  /**
   * Calculates new dimensions while maintaining aspect ratio
   */
  calculateDimensions(
    originalWidth: number,
    originalHeight: number,
    targetWidth?: number,
    targetHeight?: number,
    maintainAspectRatio: boolean = true
  ): { width: number; height: number } {
    if (!targetWidth && !targetHeight) {
      return { width: originalWidth, height: originalHeight };
    }

    if (!maintainAspectRatio) {
      return {
        width: targetWidth || originalWidth,
        height: targetHeight || originalHeight
      };
    }

    const aspectRatio = originalWidth / originalHeight;

    if (targetWidth && targetHeight) {
      // Both dimensions provided - choose the one that maintains aspect ratio better
      const widthBasedHeight = targetWidth / aspectRatio;
      const heightBasedWidth = targetHeight * aspectRatio;

      if (Math.abs(widthBasedHeight - targetHeight) <= Math.abs(heightBasedWidth - targetWidth)) {
        return { width: targetWidth, height: Math.round(widthBasedHeight) };
      } else {
        return { width: Math.round(heightBasedWidth), height: targetHeight };
      }
    }

    if (targetWidth) {
      return {
        width: targetWidth,
        height: Math.round(targetWidth / aspectRatio)
      };
    }

    if (targetHeight) {
      return {
        width: Math.round(targetHeight * aspectRatio),
        height: targetHeight
      };
    }

    return { width: originalWidth, height: originalHeight };
  }

  /**
   * Processes an image with the specified options
   */
  async processImage(
    image: HTMLImageElement,
    options: ImageProcessingOptions
  ): Promise<ProcessedImageResult> {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');

    if (!ctx) {
      throw new Error('Canvas context not available');
    }

    // Calculate new dimensions
    const dimensions = this.calculateDimensions(
      image.naturalWidth,
      image.naturalHeight,
      options.width,
      options.height,
      options.maintainAspectRatio
    );

    canvas.width = dimensions.width;
    canvas.height = dimensions.height;

    // Enable image smoothing for better quality
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';

    // Draw the resized image
    ctx.drawImage(image, 0, 0, dimensions.width, dimensions.height);

    // Convert to blob with specified format and quality
    const blob = await this.canvasToBlob(canvas, options.format, options.quality);
    const dataUrl = canvas.toDataURL(`image/${options.format}`, options.quality);

    return {
      blob,
      dataUrl,
      width: dimensions.width,
      height: dimensions.height,
      size: blob.size
    };
  }

  /**
   * Converts canvas to blob with proper format handling
   */
  private canvasToBlob(
    canvas: HTMLCanvasElement,
    format: string,
    quality?: number
  ): Promise<Blob> {
    return new Promise((resolve, reject) => {
      const mimeType = `image/${format}`;
      const qualityValue = format === 'jpeg' ? (quality || 0.9) : undefined;

      canvas.toBlob(
        (blob) => {
          if (blob) {
            resolve(blob);
          } else {
            reject(new Error('Failed to convert canvas to blob'));
          }
        },
        mimeType,
        qualityValue
      );
    });
  }

  /**
   * Downloads the processed image
   */
  downloadImage(blob: Blob, filename: string, format: string): void {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    
    link.href = url;
    link.download = `${filename}.${format}`;
    link.style.display = 'none';
    
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    
    // Clean up the URL object
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }

  /**
   * Generates a filename based on original name and processing options
   */
  generateFilename(originalName: string, options: ImageProcessingOptions): string {
    const nameWithoutExt = originalName.replace(/\.[^/.]+$/, '');
    const timestamp = new Date().getTime();
    const dimensions = options.width || options.height ? 
      `_${options.width || 'auto'}x${options.height || 'auto'}` : '';
    
    return `${nameWithoutExt}${dimensions}_${timestamp}`;
  }

  /**
   * Gets file size in human readable format
   */
  formatFileSize(bytes: number): string {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }
}