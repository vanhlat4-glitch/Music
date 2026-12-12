/**
 * Gom dữ liệu tần số của AnalyserNode thành `bands` mức 0..1 (thang log để dải trầm không chiếm hết, bỏ phần trên cùng
 * gần như không có năng lượng). Dải hẹp hơn 1 bin (dải trầm) nội suy tuyến tính giữa hai bin để các thanh bên cạnh
 * không trùng nhau. `bytes` là bộ đệm dùng lại (Uint8Array dài frequencyBinCount); `out` là mảng kết quả dài `bands`.
 */
export function computeBandLevels(
  analyser: Pick<AnalyserNode, 'getByteFrequencyData' | 'frequencyBinCount'>,
  bytes: Uint8Array<ArrayBuffer>,
  out: Float32Array,
): Float32Array {
  analyser.getByteFrequencyData(bytes);
  const bands = out.length;
  const n = bytes.length;
  const maxBin = Math.max(3, n * 0.6);
  const at = (x: number) => {
    const i = Math.min(n - 1, Math.max(0, Math.floor(x)));
    const f = x - Math.floor(x);
    return bytes[i] * (1 - f) + bytes[Math.min(n - 1, i + 1)] * f;
  };
  for (let b = 0; b < bands; b++) {
    const lo = Math.pow(maxBin, b / bands);
    const hi = Math.pow(maxBin, (b + 1) / bands);
    let v: number;
    if (hi - lo < 1.5) {
      v = at((lo + hi) / 2);
    } else {
      let sum = 0;
      let count = 0;
      for (let i = Math.max(1, Math.floor(lo)); i < hi && i < n; i++) {
        sum += bytes[i];
        count++;
      }
      v = count ? sum / count : at((lo + hi) / 2);
    }
    out[b] = Math.min(1, v / 255);
  }
  return out;
}

/**
 * Tạo hình cho thanh nhịp: tự chỉnh độ nhạy từng dải (đỉnh chạy, giảm chậm), trộn với mức tuyệt đối, bóp đường cong
 * (quý nhỏ thấp, nhịp mạnh bật cao), rồi làm mượt (lên nhanh, xuống chậm). Giữ trạng thái giữa các khung.
 */
export function createBarShaper(bands: number) {
  const smooth = new Float32Array(bands);
  const peak = new Float32Array(bands).fill(0.25);
  return {
    /** Ghi kết quả 0..1 vào `out` từ `levels` (0..1), `dt` giây từ khung trước. */
    update(levels: Float32Array, dt: number, out: Float32Array, curve = 1.7) {
      const d = Math.min(0.3, Math.max(0.001, dt));
      const decay = Math.pow(0.5, d / 3); // đỉnh giảm một nửa sau ~3s
      const attack = 1 - Math.exp(-d * 28);
      const release = 1 - Math.exp(-d * 6);
      for (let b = 0; b < bands; b++) {
        const l = levels[b];
        peak[b] = Math.max(l, peak[b] * decay, 0.2);
        const norm = Math.min(1, l / peak[b]);
        const v = Math.pow(0.55 * norm + 0.45 * l, curve);
        smooth[b] += (v - smooth[b]) * (v > smooth[b] ? attack : release);
        out[b] = Math.min(1, Math.max(0, smooth[b]));
      }
      return out;
    },
    reset() {
      smooth.fill(0);
      peak.fill(0.25);
    },
  };
}
