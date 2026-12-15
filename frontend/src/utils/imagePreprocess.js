const MAX_CLIENT_IMAGE_BYTES = Math.round(3.5 * 1024 * 1024);
const MAX_CLIENT_IMAGE_DIMENSION = 1800;
function computeScaledDimensions(width, height, maxDimension = MAX_CLIENT_IMAGE_DIMENSION) {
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
    resized: true
  };
}
function loadImageElement(blobUrl) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error("Gagal memuat gambar untuk kompresi."));
    img.src = blobUrl;
  });
}
function canvasToBlob(canvas, mimeType, quality) {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}
async function compressReceiptImageIfNeeded(file, maxBytes = MAX_CLIENT_IMAGE_BYTES, maxDimension = MAX_CLIENT_IMAGE_DIMENSION) {
  if (file.size <= maxBytes) {
    return file;
  }
  if (typeof document === "undefined" || typeof URL === "undefined") {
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
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return file;
    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(img, 0, 0, width, height);
    const qualities = [0.86, 0.78, 0.7, 0.62];
    let bestBlob = null;
    for (const quality of qualities) {
      const candidate = await canvasToBlob(canvas, "image/jpeg", quality);
      if (!candidate) continue;
      bestBlob = candidate;
      if (candidate.size <= maxBytes) {
        break;
      }
    }
    if (!bestBlob || bestBlob.size >= file.size) {
      return file;
    }
    const baseName = file.name.replace(/\.[^.]+$/, "") || "struk-spendly";
    return new File([bestBlob], `${baseName}.jpg`, {
      type: "image/jpeg",
      lastModified: Date.now()
    });
  } catch {
    return file;
  } finally {
    URL.revokeObjectURL(blobUrl);
  }
}
export {
  MAX_CLIENT_IMAGE_BYTES,
  MAX_CLIENT_IMAGE_DIMENSION,
  compressReceiptImageIfNeeded,
  computeScaledDimensions
};
