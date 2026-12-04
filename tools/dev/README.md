# Development tools (hub #533)

Not served. Headless Chrome is expected at `/usr/bin/google-chrome` with Playwright installed globally; WebGL runs in software (SwiftShader), so use these for pictures and correctness, never for speed. Add `?gpu=on` to force the card in headless.

| File | Use |
|---|---|
| `phone-build.cjs` | `node tools/dev/phone-build.cjs` from the repo root writes `scale/phone.html`, one self-contained file for iPhone previews. Push it with `git add -f` to a branch `preview/iphone-orbit-<sha>` together with `.github/workflows/apple-preview.yml` (copy it from `preview/iphone-orbit-2dc2ec4`); Actions runs Apple's WebKit on it. Preview URL: `https://rawcdn.githack.com/bomberJV/scale-of-the-universe/<preview commit>/scale/phone.html`. If the check fails on a `carbonads` access-control error, githack injected an ad: rerun. |
| `popscan.cjs` | `node popscan.cjs <url> <outdir> <from> <to> <step>`: steps the zoom slider, one phone-size JPEG per step. |
| `labels.cjs` | `node labels.cjs <url> <out.json> <from> <to> <step> [pc]`: records every name drawn (text, alpha, place) per slider step, on a virtual clock. |
| `labelscan.py` | `python3 labelscan.py <labels.json> <W> <H>`: lists names that appear, vanish, jump in alpha or move in one step (phone 348 358, PC 853 533). A scan depends on where it starts (names remember their side). |
| `film.cjs` | `node film.cjs <url> <fromSlider> <toSlider> <frames> <outPrefix> [desktop]`: a filmstrip of frames. |
| `sheet.py` | `python3 sheet.py <prefix> <out.png> <columns>`: contact sheet of a filmstrip. |
| `shot.cjs` | `node shot.cjs <url> <out.png> <slider> [w h dpr]`: one still. |
| `dt.cjs` | `node dt.cjs <url> <from> <to> [frames]`: frame intervals during a glide. |

Slider: 1000 steps over the range, 0.062 decades each. 0 ≈ Planck length, 474 ≈ 6 µm, 486 ≈ 31 µm, 503 ≈ 330 µm, 533 ≈ 2.2 cm, 557.5 ≈ 71 cm, 591 ≈ 90 m, 608 ≈ 1 km, 619 ≈ 5 km, 629 ≈ 20 km, 950 ≈ 160 Mly, 1000 the far end.
