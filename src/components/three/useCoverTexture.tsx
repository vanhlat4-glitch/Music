'use client';

import { useTexture } from '@react-three/drei';
import { SRGBColorSpace, type Texture } from 'three';

const MAX_SIZE = 2048;

/** Gọi sau khi tải (hàm ở module-level để useTexture không chạy lại mỗi render). */
function configureCover(tex: Texture | Texture[]) {
  for (const t of Array.isArray(tex) ? tex : [tex]) {
    // drei gọi lại callback này mỗi lần một component dùng texture đã có trong cache: cấu hình + `needsUpdate` chỉ một lần,
    // nếu không texture đã upload lên GPU sẽ bị upload + tạo mipmap lại ở mỗi lần gắn (cú giật khi dựng vòng bìa nổi bật).
    if (t.userData.coverConfigured) continue;
    t.userData.coverConfigured = true;
    t.colorSpace = SRGBColorSpace;
    t.anisotropy = 8;
    const img = t.image as (HTMLImageElement | ImageBitmap | undefined);
    if (img && img.width > MAX_SIZE && typeof document !== 'undefined') {
      // Ràng buộc chung: texture <= 2048px. Thu nhỏ bằng canvas.
      const k = MAX_SIZE / Math.max(img.width, img.height);
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * k);
      c.height = Math.round(img.height * k);
      c.getContext('2d')?.drawImage(img, 0, 0, c.width, c.height);
      t.image = c;
    }
    t.needsUpdate = true;
  }
}

/**
 * Tải ảnh bìa (URL hoặc data URL) thành Texture sRGB, tối đa 2048px.
 * Cache theo `src` (useLoader) và dùng chung giữa các <Vinyl>; component Suspend khi đang tải.
 */
export function useCoverTexture(src: string): Texture {
  return useTexture(src, configureCover);
}

export default useCoverTexture;
