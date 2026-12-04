"use client";

export interface OptimizeImageOptions {
  maxDimension: number;
  quality?: number;
  squareCrop?: boolean;
  fileNameBase?: string;
}

function loadImageFromFile(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error("Não foi possível ler o arquivo de imagem."));
    };
    img.src = objectUrl;
  });
}

function canvasToBlob(
  canvas: HTMLCanvasElement,
  mimeType: string,
  quality: number
): Promise<Blob | null> {
  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), mimeType, quality);
  });
}

/**
 * Comprime e redimensiona uma imagem no navegador para WebP (ou JPEG fallback),
 * reduzindo drasticamente o consumo do Supabase Storage.
 */
export async function optimizeImageToWebP(
  file: File,
  options: OptimizeImageOptions
): Promise<File> {
  const {
    maxDimension,
    quality = 0.82,
    squareCrop = false,
    fileNameBase,
  } = options;

  try {
    const img = await loadImageFromFile(file);
    const srcW = img.naturalWidth || img.width;
    const srcH = img.naturalHeight || img.height;

    if (!srcW || !srcH) {
      return file;
    }

    const canvas = document.createElement("canvas");
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      return file;
    }

    if (squareCrop) {
      const side = Math.min(srcW, srcH);
      const sx = Math.floor((srcW - side) / 2);
      const sy = Math.floor((srcH - side) / 2);
      const target = Math.min(maxDimension, side);

      canvas.width = target;
      canvas.height = target;
      ctx.drawImage(img, sx, sy, side, side, 0, 0, target, target);
    } else {
      const scale = Math.min(1, maxDimension / Math.max(srcW, srcH));
      const targetW = Math.max(1, Math.round(srcW * scale));
      const targetH = Math.max(1, Math.round(srcH * scale));

      canvas.width = targetW;
      canvas.height = targetH;
      ctx.drawImage(img, 0, 0, targetW, targetH);
    }

    const webpBlob = await canvasToBlob(canvas, "image/webp", quality);
    const finalBlob =
      webpBlob ?? (await canvasToBlob(canvas, "image/jpeg", quality));

    if (!finalBlob) {
      return file;
    }

    const ext = finalBlob.type === "image/webp" ? "webp" : "jpg";
    const baseName =
      fileNameBase ||
      file.name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]/g, "-") ||
      "imagem";

    return new File([finalBlob], `${baseName}.${ext}`, {
      type: finalBlob.type,
      lastModified: Date.now(),
    });
  } catch {
    return file;
  }
}
