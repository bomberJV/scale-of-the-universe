# Development tools (hub #533)

Not served. Playwright must be installed. `labels.cjs` and `popscan.cjs` use its managed Chromium or `CHROME_BIN`; the older still/film tools expect `/usr/bin/google-chrome`. WebGL runs in software (SwiftShader), so use these for pictures and correctness, never for speed. Add `?gpu=on` to force the card in headless.

| File | Use |
|---|---|
| `phone-build.cjs`, `check-phone.cjs` | With TypeScript installed, build and validate `scale/phone.html` from the current HTML, CSS and scripts. It retains page defaults, exclusions, script order and American spelling. Runtime audio, the borough map and deep-star files still load from the same revision. Pushing a `preview/iphone-orbit-*` branch runs the preview workflow: build, commit only the generated preview to that branch, then test it on Apple WebKit. The immutable preview address is `https://rawcdn.githack.com/bomberJV/scale-of-the-universe/<preview commit>/scale/phone.html?full=all`. |
| `popscan.cjs` | `node tools/dev/popscan.cjs <url> <outdir> <from> <to> <step> [phone\|pc] [day\|night]`: composed scene JPEGs and `scan.json`, with fixed sun and street clocks. Use `?full=all` for the delivered policy; a test-only context shim permits software WebGL while keeping Safari's fallbacks. Uses Playwright's installed Chromium, or `CHROME_BIN` / `CHROME_PATH`. |
| `popscan.py` | `python3 tools/dev/popscan.py <outdir> [top]`: ranks isolated pixel changes against neighboring frames and writes `summary.json` plus candidate triplets. Needs Pillow and NumPy. Flags need visual review: ordinary zoom, projection changes and labels can score highly. |
| `labels.cjs` | `node labels.cjs <url> <out.json> <from> <to> <step> [pc]`: records every name drawn (text, alpha, place) per slider step, on a virtual animation clock. Test-only response instrumentation keeps skin/galaxy work budgets on real time. Writes `.meta.json` with actual canvas geometry, GPU/native capture counts and patched files. Uses Playwright's Chromium or `CHROME_BIN`. |
| `labelscan.py` | `python3 labelscan.py <labels.json> [W H] [--json report.json]`: lists names that appear, vanish, jump in alpha or move in one step. Uses metadata dimensions when W/H are omitted; older scans used phone 348×358 and PC 853×533. A scan depends on where it starts (names remember their side). |
| `film.cjs` | `node film.cjs <url> <fromSlider> <toSlider> <frames> <outPrefix> [desktop]`: a filmstrip of frames. |
| `sheet.py` | `python3 sheet.py <prefix> <out.png> <columns>`: contact sheet of a filmstrip. |
| `shot.cjs` | `node shot.cjs <url> <out.png> <slider> [w h dpr]`: one still. |
| `dt.cjs` | `node dt.cjs <url> <from> <to> [frames]`: frame intervals during a glide. |

Slider: 1000 steps over the range, 0.062 decades each. 0 ≈ Planck length, 474 ≈ 6 µm, 486 ≈ 31 µm, 503 ≈ 330 µm, 533 ≈ 2.2 cm, 557.5 ≈ 71 cm, 591 ≈ 90 m, 608 ≈ 1 km, 619 ≈ 5 km, 629 ≈ 20 km, 950 ≈ 160 Mly, 1000 the far end.

For a whole-range pixel pass, run 0–1000 at step 1 in all four phone/PC and day/night combinations, then revisit suspicious intervals at 0.25 or finer. The scanner pins test-only GPU pacers to level 0 so software rendering cannot silently reduce quality. Reduced motion freezes the street's animation, while a virtual clock advances fades at 66.7 ms per slider step (override with `POP_STEP_MS`); background skin and galaxy builders keep real clock deadlines. `WAIT` controls extra settling time (default 60 ms). The scan captures the entire scene window, including WebGL layers beneath the main canvas. It hides the DOM width readout and sound control, recording the width in JSON instead, so those controls do not dominate pixel differences. Never report a clean ranking as proof that nothing pops between samples or on a real device.
