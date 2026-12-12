declare global {
  interface Window {
    /** Móc kiểm thử: ép bước dò WebGL thất bại. */
    __MATB_NO_WEBGL?: boolean;
    /** Móc kiểm thử: ép cảnh 3D ném lỗi (để thử error boundary). */
    __MATB_FAIL_CANVAS?: boolean;
    /** Móc kiểm thử (chỉ đọc): số khung hình R3F đã render. */
    __MATB_FRAMES?: number;
    /** Móc kiểm thử (chỉ đọc): số đèn trong scene của Canvas trang chủ. */
    __MATB_LIGHT_COUNT?: () => number;
    /** Móc kiểm thử (chỉ đọc): trạng thái đĩa hero — `flip` 0..1 (lật 180°), tỉ lệ, Y, và có máy quay đĩa trong scene không. */
    __MATB_VINYL?: () => { flip: number; scale: number; y: number; turntable: boolean };
    /** Móc kiểm thử: renderer của Canvas trang chủ (đọc gl.info). */
    __MATB_GL?: import('three').WebGLRenderer;
    /** Móc kiểm thử (chỉ đọc): toạ độ màn hình (clientX/Y) tâm bìa thứ i của vòng nổi bật; null khi vòng chưa hiện. */
    __MATB_COVER_POS?: (i: number) => { x: number; y: number } | null;
  }
}

let webglCache: boolean | null = null;

/** Dò WebGL một lần (kết quả được nhớ). Chỉ gọi ở client. */
export function webglSnapshot(): boolean {
  if (webglCache === null) {
    if (window.__MATB_NO_WEBGL) return false;
    try {
      const c = document.createElement('canvas');
      const gl = (c.getContext('webgl2') || c.getContext('webgl')) as WebGLRenderingContext | null;
      webglCache = !!gl;
      // Trả context ngay: nếu không, mỗi lần dò chiếm một context WebGL cho tới khi bị GC.
      gl?.getExtension('WEBGL_lose_context')?.loseContext();
    } catch {
      webglCache = false;
    }
  }
  return webglCache;
}

export const noopSubscribe = () => () => {};
