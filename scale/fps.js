// A frame-rate readout for finding slow stretches on a phone: add ?fps to the page's address.
// It shows the rate now, the slowest frame of the last second, the time spent drawing, and then
// one row for each power of ten of frame width visited: mean rate, worst frame, share of slow frames.
export function frameMeter() {
  let on = false;
  try { on = new URLSearchParams(location.search).has('fps'); } catch { /* no address to read */ }
  if (!on) return null;
  const el = document.createElement('div');
  el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:50;font:11px/1.35 ui-monospace,Menlo,monospace;color:#d8ffd0;background:#000c;padding:6px 8px;border-radius:6px;white-space:pre;pointer-events:none';
  document.body.append(el);
  const recent = [], bands = new Map(); let shown = 0;
  return (delta, drawMs, lw, now) => {
    if (!(delta > 0) || delta > 1000) return;
    recent.push([now, delta, drawMs]); while (recent.length && now - recent[0][0] > 1000) recent.shift();
    const k = Math.floor(lw); let b = bands.get(k); if (!b) bands.set(k, b = { n: 0, sum: 0, worst: 0, slow: 0 });
    b.n++; b.sum += delta; b.worst = Math.max(b.worst, delta); if (delta > 34) b.slow++;
    if (now - shown < 250) return; shown = now;
    const mean = recent.reduce((a, r) => a + r[1], 0) / recent.length, worst = Math.max(...recent.map(r => r[1])), draw = recent.reduce((a, r) => a + r[2], 0) / recent.length;
    const rows = [...bands].sort((a, b) => b[0] - a[0]).map(([k, b]) => `1e${k} m`.padEnd(8) + `${(1000 / (b.sum / b.n)).toFixed(0).padStart(3)} fps  worst ${b.worst.toFixed(0).padStart(4)} ms  slow ${String(Math.round(100 * b.slow / b.n)).padStart(2)}%`);
    el.textContent = `${(1000 / mean).toFixed(0)} fps · worst ${worst.toFixed(0)} ms · draw ${draw.toFixed(1)} ms\n` + rows.join('\n');
  };
}
