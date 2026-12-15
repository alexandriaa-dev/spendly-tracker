export const MAX_CLIENT_IMAGE_BYTES = Math.round(3.5 * 1024 * 1024); // 3.5 MB (safely under 4.5 MB Vercel limit)
export const MAX_CLIENT_IMAGE_DIMENSION = 1800;

export interface ScaledDimensions {
  width: number;
  height: number;
  resized: boolean;
}

export function computeScaledDimensions(
  width: number,
  height: number,
  maxDimension: number = MAX_CLIENT_IMAGE_DIMENSION
): ScaledDimensions {
  const safeW = Math.max(1, Math.round(width));
  const safeH = Math.max(1, Math.round(height));
  const safeMax = Math.max(320, Math.round(maxDimension));

  if (safeW <= safeMax && safeH <= safeMax) {
    return { width: safeW, height: safeH, resized: false };
  }

  const ratio = Math.min(safeMax / safeW, safeMax / safeH);
  return {
    width: Math.max(1, Math.round(safeW * ratio)),
    height: Math.max(1, Math.round(safeH * ratio)),
    resized: true,
  };
}

function loadImageElement(blobUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Gagal memuat gambar untuk kompresi.'));
    img.src = blobUrl;
  });
}

function canvasToBlob(canvas: HTMLCanvasElement, mimeType: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

export async function compressReceiptImageIfNeeded(
  file: File,
  maxBytes: number = MAX_CLIENT_IMAGE_BYTES,
  maxDimension: number = MAX_CLIENT_IMAGE_DIMENSION
): Promise<File> {
  if (file.size <= maxBytes) {
    return file;
  }
  if (typeof document === 'undefined' || typeof URL === 'undefined') {
    return file;
  }

  const blobUrl = URL.createObjectURL(file);
  try {
    const img = await loadImageElement(blobUrl);
    const { width, height } = computeScaledDimensions(
      img.naturalWidth || img.width,
      img.naturalHeight || img.height,
      maxDimension
    );

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    if (!ctx) return file;

    // White backdrop ensures transparent PNG/WEBP screenshots stay readable as JPEG
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, 0, 0, width, height);

    const qualities = [0.86, 0.78, 0.7, 0.62];
    let bestBlob: Blob | null = null;
    for (const quality of qualities) {
      const candidate = await canvasToBlob(canvas, 'image/jpeg', quality);
      if (!candidate) continue;
      bestBlob = candidate;
      if (candidate.size <= maxBytes) {
        break;
      }
    }

    if (!bestBlob || bestBlob.size >= file.size) {
      return file;
    }

    const baseName = file.name.replace(/\.[^.]+$/, '') || 'struk-spendly';
    return new File([bestBlob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  } catch {
    // Fall back to original file if canvas compression fails
    return file;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
