import { supabase } from './supabase';

const BUCKET_NAME = 'coupleLove';
const MAX_IMAGE_DIMENSION = 1200;
const IMAGE_QUALITY = 0.8;

/**
 * 前端壓縮圖片：等比例縮放至最大邊 1200px 並轉為 WebP
 * GIF / SVG 不壓縮以保留動畫或向量特性；若壓縮後反而變大則保留原檔
 */
async function compressImage(
  file: File,
  maxDimension = MAX_IMAGE_DIMENSION,
  quality = IMAGE_QUALITY
): Promise<File> {
  if (!file.type.startsWith('image/') || file.type === 'image/gif' || file.type === 'image/svg+xml') {
    return file;
  }

  return new Promise((resolve) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let { width, height } = img;
      if (width > maxDimension || height > maxDimension) {
        const scale = maxDimension / Math.max(width, height);
        width = Math.round(width * scale);
        height = Math.round(height * scale);
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        resolve(file);
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);

      const exportBlob = (mimeType: 'image/webp' | 'image/jpeg', ext: string) => {
        canvas.toBlob(
          (blob) => {
            if (!blob) {
              if (mimeType === 'image/webp') {
                exportBlob('image/jpeg', 'jpg');
              } else {
                resolve(file);
              }
              return;
            }
            if (blob.size >= file.size && width === img.width && height === img.height) {
              resolve(file);
              return;
            }
            const baseName = file.name.replace(/\.[^/.]+$/, '') || 'image';
            resolve(new File([blob], `${baseName}.${ext}`, { type: blob.type || mimeType }));
          },
          mimeType,
          quality
        );
      };

      exportBlob('image/webp', 'webp');
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(file);
    };

    img.src = objectUrl;
  });
}

/**
 * 上傳圖片至 Supabase Storage (coupleLove bucket)
 * 上傳前自動進行前端壓縮；若 Supabase 尚未配置或離線，自動降級為 Base64 Data URL
 */
export async function uploadWishImage(file: File): Promise<string> {
  const processedFile = await compressImage(file);

  if (!supabase) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = (error) => reject(error);
      reader.readAsDataURL(processedFile);
    });
  }

  // 取得副檔名
  const fileExt =
    processedFile.type === 'image/webp'
      ? 'webp'
      : processedFile.name.split('.').pop()?.toLowerCase() || 'jpg';
  const fileName = `${Date.now()}_${Math.random().toString(36).substring(2, 8)}.${fileExt}`;
  const filePath = `favorites/${fileName}`;

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(filePath, processedFile, {
      cacheControl: '3600',
      upsert: true,
      contentType: processedFile.type || 'image/jpeg',
    });

  if (uploadError) {
    console.error('[imageService] Supabase upload error:', uploadError);
    throw uploadError;
  }

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(filePath);
  return data.publicUrl;
}

/**
 * 自 Supabase Storage 刪除圖片
 */
export async function deleteWishImage(imageUrl?: string): Promise<void> {
  if (!supabase || !imageUrl) return;

  try {
    const url = new URL(imageUrl);
    const searchMarker = `/storage/v1/object/public/${BUCKET_NAME}/`;
    const markerIndex = url.pathname.indexOf(searchMarker);

    if (markerIndex !== -1) {
      const filePath = decodeURIComponent(url.pathname.substring(markerIndex + searchMarker.length));
      if (filePath) {
        await supabase.storage.from(BUCKET_NAME).remove([filePath]);
      }
    }
  } catch (err) {
    console.warn('[imageService] 刪除 Supabase 圖片時提示 (可忽略):', err);
  }
}

