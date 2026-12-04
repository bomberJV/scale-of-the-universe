# Development tools (hub #533)

Development tools; Playwright must be installed. `labels.cjs` and `popscan.cjs` use its managed Chromium or `CHROME_BIN`; the older still/film tools expect `/usr/bin/google-chrome`. WebGL runs in software (SwiftShader), so use these for pictures and correctness, never for speed. The current scanners permit software contexts internally while preserving the actual `?full=all` surface policy. Use `?gpu=on` only when deliberately testing forced GPU behavior.

| File | Use |
|---|---|
| `phone-build.cjs`, `check-phone.cjs` | With TypeScript installed, build and validate `scale/phone.html` from the current HTML, CSS and scripts. It retains page defaults, exclusions, script order and American spelling. Runtime audio, the borough map and deep-star files still load from the same revision. Pushing a `preview/iphone-orbit-*` branch runs the preview workflow: build, commit only the generated preview to that branch, then test it on Apple WebKit. The immutable preview address is `https://rawcdn.githack.com/bomberJV/scale-of-the-universe/<preview commit>/scale/phone.html?full=all`. |
| `popscan.cjs` | `node tools/dev/popscan.cjs <url> <outdir> <from> <to> <step> [phone\|pc] [day\|night]`: composed scene JPEGs and `scan.json`, with fixed sun and street clocks. Use `?full=all` for the delivered policy; a test-only context shim permits software WebGL while keeping Safari's fallbacks. Uses Playwright's installed Chromium, or `CHROME_BIN` / `CHROME_PATH`. |
| `popscan.py` | `python3 tools/dev/popscan.py <outdir> [top]`: ranks isolated pixel changes against neighboring frames and writes `summary.json` plus candidate triplets. Needs Pillow and NumPy. Flags need visual review: ordinary zoom, projection changes and labels can score highly. |
| `labels.cjs` | `node labels.cjs <url> <out.json> <from> <to> <step> [pc]`: records every name drawn (text, alpha, place) per slider step, on a virtual animation clock. Test-only response instrumentation keeps skin/galaxy work budgets on real time. Writes `.meta.json` with actual canvas geometry, native/facade counts, separate atlas and native-fallback counts, and patched files. Uses Playwright's Chromium or `CHROME_BIN`. |
| `labelscan.py` | `python3 labelscan.py <labels.json> [W H] [--json report.json]`: lists names that appear, vanish, jump in alpha or move in one step. Uses metadata dimensions when W/H are omitted; older scans used phone 348×358 and PC 853×533. A scan depends on where it starts (names remember their side). |
| `film.cjs` | `node film.cjs <url> <fromSlider> <toSlider> <frames> <outPrefix> [desktop]`: a filmstrip of frames. |
| `sheet.py` | `python3 sheet.py <prefix> <out.png> <columns>`: contact sheet of a filmstrip. |
| `shot.cjs` | `node shot.cjs <url> <out.png> <slider> [w h dpr]`: one still. |
| `dt.cjs` | `node dt.cjs <url> <from> <to> [frames]`: frame intervals during a glide. |
| `benchmark.html` / `benchmark.js` | Open `tools/dev/benchmark.html` on the same static server or immutable repository preview, then press **Run all comparisons** on the actual device. `?entry=phone` selects generated `scale/phone.html`. Copy/Save JSON preserves raw results. |

Slider: 1000 steps over the range, about 0.062 decades each. Approximate reference widths: 0 ≈ Planck length, 474 ≈ 6 µm, 486 ≈ 31 µm, 503 ≈ 330 µm, 533 ≈ 2.2 cm, 557.5 ≈ 71 cm, 591 ≈ 90 m, 608 ≈ 1 km, 619 ≈ 5 km, 629 ≈ 20 km, 950 ≈ 160 Mly, 1000 the far end. The endpoints depend on frame geometry, so use the scan's recorded width for the actual viewport.

For a whole-range pixel pass, run 0–1000 at step 1 in all four phone/PC and day/night combinations, then revisit suspicious intervals at 0.25 or finer. The scanner pins test-only GPU pacers to level 0 so software rendering cannot silently reduce quality. The sun and street clocks are fixed, reduced motion stops autonomous animation, and the rendering clock remains real so fades and browser capture can finish normally. Optional `POP_VIRTUAL=1` uses virtual fades (66.7 ms per slider step, overridden by `POP_STEP_MS`) while keeping background skin and galaxy work budgets on real time; it is slower in some software renderers. `WAIT` controls extra settling time (default 60 ms). The scan captures the entire scene window, including WebGL layers beneath the main canvas. It hides the DOM width readout and sound control, recording the width in JSON instead, so those controls do not dominate pixel differences. Never report a clean ranking as proof that nothing pops between samples or on a real device.

`.github/workflows/gpu-popscan.yml` runs on `qa/scale533-scan-*` branch pushes or manual dispatch. It runs the other three pixel conditions alongside a local phone/day pass, plus the missing PC label range at 0.25. Dedicated phone/day and remainder branch prefixes select overlapping chunks without repeating completed ranges or the label scan. Each scan is bounded to 19 minutes and each job to 25. Artifacts contain the checked-out source SHA, all frame measurements, candidate contact sheets, endpoint images and the candidates' neighboring images; other full images are omitted to keep storage small, and artifacts expire after three days. A watchdog may leave a valid recorded prefix: report the actual range from `scan.json`, never the requested range or stray images beyond the last checkpoint. `SCALE_SOURCE_SHA` records an explicitly supplied source revision in local scan JSON too. These software-renderer checks provide visual evidence, never real-device speed measurements.

The December 4 pickup's results and release gates are recorded in [hub-533-status.md](hub-533-status.md).

## Real-device frame costs

The benchmark is a development page, not a production control. Its `?benchmark`-only app hook
pauses the normal animation, fixes the scene width/camera and samples the same `draw()` used by
ordinary visits. Normal visits expose no benchmark API and perform no diagnostic pixel reads.
The six widths are 100 Mly, 1 Gly, 1 km, 5 km, 50 cm and 20 cm. Each warms up, then contributes
20 samples per round. Mode order reverses for the second round. GPU and tier session switches
are restored afterward; nothing is uploaded.

`scriptMs` ends when `draw()` returns. `finishedMs` also reads a pixel from the main canvas,
the wavelength strip and the visible WebGL street underlay. Reading only the main canvas misses
that independent layer at 50 cm and 20 cm. These are finished drawing-buffer costs, **not**
composition, display scan-out, input latency or FPS. The diagnostic reads alter the pipeline;
use the separate `?fps` sweep for ordinary animation behavior. Quality is pinned at level 0
during measurement so readback stalls cannot choose a lower detail level. Software renderers
are refused, and hidden tabs or changed viewport/density abort the run. Hold the laptop's power
setting constant and record whether it is plugged in when sharing results.

`tests/browser/benchmark.cjs` checks the guarded hook, fallback density and position payloads,
the street-underlay completion read and rejection of software performance results. Run it with
`SCALE_TEST_URL` and, where needed, `CHROME_BIN`. `tests/benchmark-ui.test.mjs` uses explicitly fake
samples to check the complete comparison matrix, preview selection, cancellation on resize and
session restoration; those fixture values are not performance evidence.
