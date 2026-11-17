/**
 * Utility to compress and optimize images before saving to LocalStorage and Firestore.
 * Prevents exceeding Firestore 1MB document limit and LocalStorage 5MB quota.
 */

export type AssetType = 'logo' | 'signature' | 'bismillah' | 'border' | 'avatar' | 'general';

interface CompressionConfig {
  maxWidth: number;
  maxHeight: number;
  mimeType: 'image/png' | 'image/jpeg' | 'image/webp';
  quality: number;
}

const CONFIGS: Record<AssetType, CompressionConfig> = {
  logo: {
    maxWidth: 400,
    maxHeight: 400,
    mimeType: 'image/png',
    quality: 0.88,
  },
  signature: {
    maxWidth: 500,
    maxHeight: 250,
    mimeType: 'image/png', // keep alpha transparency for signatures
    quality: 0.85,
  },
  bismillah: {
    maxWidth: 800,
    maxHeight: 250,
    mimeType: 'image/png',
    quality: 0.88,
  },
  border: {
    maxWidth: 1100,
    maxHeight: 1550, // A4 ratio (~1:1.414)
    mimeType: 'image/jpeg', // JPEG reduces border size significantly to ~60-120KB
    quality: 0.82,
  },
  avatar: {
    maxWidth: 300,
    maxHeight: 300,
    mimeType: 'image/jpeg',
    quality: 0.82,
  },
  general: {
    maxWidth: 800,
    maxHeight: 800,
    mimeType: 'image/jpeg',
    quality: 0.8,
  },
};

/**
 * Compresses an image file to an optimized base64 data URL.
 * Automatically respects transparency for signatures and logos.
 */
export async function compressImageForUpload(
  file: File | Blob,
  type: AssetType = 'general'
): Promise<string> {
  return new Promise((resolve, reject) => {
    // If the file is SVG, SVGs are vector text and typically very small
    if ('type' in file && file.type === 'image/svg+xml') {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (err) => reject(err);
      reader.readAsDataURL(file);
      return;
    }

    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      const config = CONFIGS[type] || CONFIGS.general;
      let { width, height } = img;

      // Calculate aspect ratio preserving downscaled dimensions
      if (width > config.maxWidth || height > config.maxHeight) {
        const ratio = Math.min(config.maxWidth / width, config.maxHeight / height);
        width = Math.round(width * ratio);
        height = Math.round(height * ratio);
      }

      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, width);
      canvas.height = Math.max(1, height);
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('Canvas 2D context not available'));
        return;
      }

      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';

      // For JPEG, fill background with white so transparency doesn't turn black
      if (config.mimeType === 'image/jpeg') {
        ctx.fillStyle = '#FFFFFF';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

      let outputDataUrl = canvas.toDataURL(config.mimeType, config.quality);

      // If output is still huge (> 350KB), apply secondary downscaling pass
      if (outputDataUrl.length > 350 * 1024) {
        const secondaryScale = 0.75;
        const c2 = document.createElement('canvas');
        c2.width = Math.max(1, Math.round(canvas.width * secondaryScale));
        c2.height = Math.max(1, Math.round(canvas.height * secondaryScale));
        const ctx2 = c2.getContext('2d');
        if (ctx2) {
          ctx2.imageSmoothingEnabled = true;
          ctx2.imageSmoothingQuality = 'high';
          if (config.mimeType === 'image/jpeg') {
            ctx2.fillStyle = '#FFFFFF';
            ctx2.fillRect(0, 0, c2.width, c2.height);
          }
          ctx2.drawImage(canvas, 0, 0, c2.width, c2.height);
          outputDataUrl = c2.toDataURL(config.mimeType, Math.max(0.7, config.quality - 0.1));
        }
      }

      resolve(outputDataUrl);
    };

    img.onerror = (err) => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('Gagal memuat gambar untuk kompresi: ' + err));
    };

    img.src = objectUrl;
  });
}
