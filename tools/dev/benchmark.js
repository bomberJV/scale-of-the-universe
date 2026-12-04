/* Development-only interactive benchmark. No network writes; no device timings are uploaded. */
(() => {
  'use strict';
  const $ = id => document.getElementById(id);
  const frame = $('frame'), start = $('start'), status = $('status');
  const LY = 9.4607304725808e15;
  const widths = [['100 Mly', 100e6 * LY], ['1 Gly', 1e9 * LY], ['1 km', 1000], ['5 km', 5000], ['50 cm', .5], ['20 cm', .2]];
  const modes = [{ key: 'default', query: { gpu: 'auto' } }, { key: 'full', query: { gpu: 'auto', full: 'all' } }, { key: '2d', query: { gpu: 'off' } }];
  const sessionKeys = ['studio-gpu', 'studio-tier', 'studio-tier-drop', 'studio-approve', 'card-city', 'card-galaxies', 'card-pullback', 'card-streetblur', 'card-milkyway', 'card-redzoom', 'card-scaledensity'];
  let cancelled = false, result = null, abortLoad = null;
  if (new URLSearchParams(location.search).get('entry') === 'phone') $('entry').value = 'phone';
  const check = () => {
    if (cancelled) throw Error('Stopped. Completed samples are kept below.');
    if (document.visibilityState !== 'visible') throw Error('The tab became hidden. Return to this tab and start a fresh run.');
    if (result && (innerWidth !== result.device.viewport[0] || innerHeight !== result.device.viewport[1] || devicePixelRatio !== result.device.devicePixelRatio)) throw Error('The window size or pixel density changed. Start again at the new size so the three pictures remain comparable.');
  };
  const nextFrame = () => new Promise((resolve, reject) => {
    check();
    const timer = setTimeout(() => reject(Error('The browser stopped delivering visible frames. Keep this tab active and rerun.')), 5000);
    requestAnimationFrame(() => { clearTimeout(timer); try { check(); resolve(); } catch (e) { reject(e); } });
  });
  const quantile = (values, q) => { const a = [...values].sort((a, b) => a - b); return a[Math.min(a.length - 1, Math.floor(a.length * q))]; };
  function hardware() {
    const canvas = document.createElement('canvas');
    let gl;
    try { gl = canvas.getContext('webgl2', { powerPreference: 'high-performance', failIfMajorPerformanceCaveat: true }); } catch { /* reported below */ }
    if (!gl) throw Error('No hardware WebGL 2 context is available. This run cannot provide graphics-card performance evidence.');
    try {
      const ext = gl.getExtension('WEBGL_debug_renderer_info');
      const renderer = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
      const vendor = String(gl.getParameter(ext ? ext.UNMASKED_VENDOR_WEBGL : gl.VENDOR));
      if (/swiftshader|llvmpipe|lavapipe|software|basic render|\bWARP\b/i.test(renderer)) throw Error('Software renderer detected (' + renderer + '). No device-performance result was collected.');
      return { renderer, vendor, hardwareContextRequested: true };
    } finally { gl.getExtension('WEBGL_lose_context')?.loseContext(); canvas.width = canvas.height = 1; }
  }
  function savedSession() {
    const saved = new Map();
    for (const key of sessionKeys) saved.set(key, sessionStorage.getItem(key));
    return () => { for (const [key, value] of saved) { if (value === null) sessionStorage.removeItem(key); else sessionStorage.setItem(key, value); } };
  }
  function clearModeMemory() { for (const key of sessionKeys) sessionStorage.removeItem(key); }
  async function scene(mode) {
    clearModeMemory();
    const url = new URL('../../scale/' + ($('entry').value === 'phone' ? 'phone.html' : 'index.html'), location.href);
    const params = { benchmark: '1', perf: '1', tier: 'auto', time: '2026-12-04T17:00:00Z', clock: '43', ...mode.query };
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const loaded = new Promise((resolve, reject) => {
      const finish = error => { clearTimeout(timeout); frame.onload = frame.onerror = null; abortLoad = null; error ? reject(error) : resolve(); };
      const timeout = setTimeout(() => finish(Error('The scene did not load within 60 seconds.')), 60000);
      frame.onload = () => finish();
      frame.onerror = () => finish(Error('Could not load the scene.'));
      abortLoad = () => finish(Error('Stopped. Completed samples are kept below.'));
    });
    frame.src = url.href; frame.hidden = false; await loaded;
    const until = performance.now() + 60000;
    while (!frame.contentWindow.scaleBenchmark) {
      check();
      if (performance.now() > until) throw Error('This preview has no benchmark hook. Rebuild it from the current branch.');
      await nextFrame();
    }
    frame.contentWindow.focus();
    return { api: frame.contentWindow.scaleBenchmark, url: url.href };
  }
  async function warm(api, label) {
    // The close-up can take over 20 seconds to finish its skin tiles on a real laptop.
    const timeoutSeconds = 90;
    const from = performance.now(); let count = 0, readyFrames = 0;
    while (true) {
      await nextFrame(); const info = api.warm(); count++;
      readyFrames = info.ready ? readyFrames + 1 : 0;
      if (performance.now() - from >= 2200 && count >= 24 && readyFrames >= 6) return info;
      if (performance.now() - from > timeoutSeconds * 1000) throw Error('The ' + label + ' scene did not settle within ' + timeoutSeconds + ' seconds. No sample was accepted for it.');
    }
  }
  function render() {
    if (!result) return;
    const text = JSON.stringify(result, null, 2);
    $('json').value = text; $('results').hidden = false;
    $('copy').disabled = $('download').disabled = false;
    $('device').textContent = [result.device.renderer, result.device.viewport.join(' × ') + ' CSS px', result.device.devicePixelRatio + ' device pixels per CSS pixel'].join(' · ');
    $('rows').replaceChildren();
    for (const mode of modes) for (const [label] of widths) {
      const sets = result.runs.filter(r => r.mode === mode.key && r.label === label);
      const samples = sets.flatMap(r => r.samples);
      if (!samples.length) continue;
      const row = document.createElement('tr');
      for (const value of [mode.key, label, quantile(samples.map(s => s.scriptMs), .5).toFixed(2) + ' ms', quantile(samples.map(s => s.finishedMs), .5).toFixed(2) + ' ms', quantile(samples.map(s => s.finishedMs), .9).toFixed(2) + ' ms', samples.length]) {
        const cell = document.createElement('td'); cell.textContent = value; row.append(cell);
      }
      $('rows').append(row);
    }
  }
  async function run() {
    cancelled = false; result = null; start.disabled = true; $('entry').disabled = true;
    $('copy').disabled = $('download').disabled = true; $('results').hidden = true;
    let restore = () => {}, active = null;
    try {
      check(); const card = hardware(); restore = savedSession();
      result = {
        schema: 'scale-device-benchmark-v1', startedAt: new Date().toISOString(), complete: false,
        source: location.href, device: { ...card, userAgent: navigator.userAgent, viewport: [innerWidth, innerHeight], devicePixelRatio },
        protocol: { samplesPerScenePerRound: 20, rounds: 2, sceneTime: '2026-12-04T17:00:00Z', trafficClock: 43, quality: 'level 0 pinned; adaptive frame rate is a separate check',
          script: 'Synchronous scene draw() including wavelength strip', finished: 'Scene draw plus main/strip pixel reads and visible WebGL street-underlay pixel read',
          presentationIncluded: false, limits: ['Synchronous readbacks alter the pipeline; these are diagnostic frame costs, not FPS.', 'Browser composition, display scan-out and input latency are not included.', 'Hardware and browser descriptions are reported by this browser; power state must be held consistent by the operator.'] },
        runs: [],
      };
      $('running').hidden = false;
      for (let round = 1; round <= 2; round++) for (const mode of round === 1 ? modes : [...modes].reverse()) {
        $('progress').textContent = 'Loading ' + mode.key + ' · round ' + round + '/2';
        active = await scene(mode);
        for (const [label, meters] of widths) {
          check(); $('progress').textContent = mode.key + ' · ' + label + ' · warming · round ' + round + '/2';
          active.api.setWidth(meters); const warmed = await warm(active.api, label);
          const samples = [];
          for (let n = 0; n < 20; n++) {
            await nextFrame(); samples.push(active.api.sample());
            $('progress').textContent = mode.key + ' · ' + label + ' · ' + (n + 1) + '/20 · round ' + round + '/2';
          }
          result.runs.push({ round, mode: mode.key, label, meters, url: active.url, state: warmed, samples });
        }
      }
      result.complete = true; result.finishedAt = new Date().toISOString();
      status.textContent = 'Finished both rounds. Copy or save the JSON to share the results. These are measured drawing-buffer costs on this device; they are not frame-rate or display-latency measurements.';
    } catch (error) {
      status.textContent = error.message || String(error);
      if (result) { result.error = status.textContent; result.finishedAt = new Date().toISOString(); }
    } finally {
      try { active?.api.resume(); } catch { /* unloaded frame */ }
      frame.hidden = true; frame.src = 'about:blank'; $('running').hidden = true;
      restore(); start.disabled = false; $('entry').disabled = false; render();
    }
  }
  start.addEventListener('click', run);
  $('cancel').addEventListener('click', () => { cancelled = true; abortLoad?.(); });
  $('copy').addEventListener('click', async () => {
    try { await navigator.clipboard.writeText($('json').value); status.textContent = 'Result JSON copied.'; }
    catch { $('json').focus(); $('json').select(); status.textContent = 'Select and copy the JSON below; this browser did not grant clipboard access.'; }
  });
  $('download').addEventListener('click', () => {
    const blob = new Blob([$('json').value], { type: 'application/json' }), url = URL.createObjectURL(blob), link = document.createElement('a');
    link.href = url; link.download = 'scale-device-benchmark.json'; link.click(); setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
})();
