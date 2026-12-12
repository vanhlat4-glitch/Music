/** Lớp phủ DOM thuần (không React) hiện FPS trung bình mỗi 0,5 giây và FPS thấp nhất trong 5 giây gần nhất. */
export function startFpsMeter(): () => void {
  const el = document.createElement('div');
  el.setAttribute('data-fps-meter', '');
  el.setAttribute('aria-hidden', 'true');
  el.style.cssText =
    'position:fixed;right:8px;bottom:8px;z-index:9999;padding:4px 8px;border-radius:4px;background:rgba(0,0,0,.75);color:#7CFC8A;font:12px/1.4 ui-monospace,monospace;pointer-events:none;white-space:pre';
  document.body.appendChild(el);

  let raf = 0;
  let frames = 0;
  let last = performance.now();
  const history: number[] = [];
  const tick = (now: number) => {
    frames++;
    if (now - last >= 500) {
      const fps = (frames * 1000) / (now - last);
      frames = 0;
      last = now;
      history.push(fps);
      if (history.length > 10) history.shift();
      el.textContent = `${fps.toFixed(0)} FPS\nthấp nhất 5s: ${Math.min(...history).toFixed(0)}`;
    }
    raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
  return () => {
    cancelAnimationFrame(raf);
    el.remove();
  };
}
