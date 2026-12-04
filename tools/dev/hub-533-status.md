# Hub #533: implementation and verification

December 4, 2026. Continued from the supplied handoff at `573249c`. Brandon approved the full-detail preview during this pickup and said it was all good. The dense-star appearance stays as reviewed. [Scale PR #18](https://github.com/bomberJV/scale-of-the-universe/pull/18) and [hub #533](https://github.com/bomberJV/brandon-studio/issues/533) record the release actions and website port.

## Review build

[Full-detail preview](https://rawcdn.githack.com/bomberJV/scale-of-the-universe/13c9fbd76b8e7ddcda64f23177a28833ac160b98/scale/phone.html?full=all) · [Device benchmark](https://rawcdn.githack.com/bomberJV/scale-of-the-universe/13c9fbd76b8e7ddcda64f23177a28833ac160b98/tools/dev/benchmark.html?entry=phone)

The immutable preview is `13c9fbd`, built from `c721e7c`. Its rendering code is the same as `dbc7f97`; the later source change only separates a specific preview-host advertising error from application failures in the test harness. Generated phone HTML stays on preview branches. It preserves the `milkyway,haze,starcolor` defaults and the `lanes` exclusion.

## Changes made during this pickup

- **Fallback density:** native main-frame density requires a usable card. GPU-off and WebGL 1-only devices retain the existing 1.65 cap, avoiding a larger CPU buffer without the intended acceleration.
- **Galaxy pacing and data:** ordinary changing-zoom frames contribute to the adaptive timing decision; allocation/upload frames are skipped. Fine survey data loads only when its card can use it. Regression checks verify both payloads contain real finer positions.
- **Preview fidelity:** the builder uses current HTML, CSS, script order and modules. It retains page defaults, exclusions and captions that the earlier generated preview had lost.
- **Redirected image assets:** night-light and borough maps set anonymous CORS before their URLs. A public-preview traversal exposed canvas taint during CPU night-light readback. The regression exercises permitted and denied redirects, drawable fallback, actual raster readback and caught scene errors.
- **Returning labels:** names resume from a still-visible ghost's position and opacity after missing several draws. At the original CHEWING GUM event, movement fell from 110.923 px to 18.788 px, and opacity change from +0.265 to +0.078. Tests cover both tags and blocks.
- **Street-to-skin composition:** the street stays in its WebGL underlay through the skin transition. A caller-owned transparent skin layer preserves the blend without copying the street's GL canvas into the main canvas every frame. It follows the main pixel budget, releases on lifecycle changes and falls back after allocation, paint or context failure. Default and unsupported paths do not allocate it.
- **Skin tile handover:** the pixel review found a brief loss of fine crease detail when new coarse tiles arrived. The replacement mixture now fades over the existing detail, including during a reversed gesture. Six forced-arrival tests cover weight continuity, numerical alpha bounds and unchanged fully-ready rendering. No extra canvas or cache-cap increase was introduced.
- **Information panels:** a pre-existing quick-reopen race could leave a panel both hidden and marked open. Open-frame and close-timer callbacks now require the current transition generation. Both forced callback orderings failed before the fix and pass afterward; the subsequent Linux WebKit street/figure check passed.
- **Device benchmark:** a guarded development page compares the six requested widths in default, full and 2D modes, records raw samples and restores visit preferences. It refuses known software renderers. Ordinary visits expose no benchmark API.

## Automated verification

| Check | Evidence | Result |
| --- | --- | --- |
| Source unit suite | [Source `c721e7c`](https://github.com/bomberJV/scale-of-the-universe/actions/runs/47346375971) | 138 passed; zero failed or skipped |
| Final Apple WebKit preview | [Run 47346375236](https://github.com/bomberJV/scale-of-the-universe/actions/runs/47346375236) | All steps passed: build, local and published previews, redirected assets, GPU-off/WebGL 1/CPU-night fallback, skin lifecycle/no-copy checks, and phone audio recovery |
| Published preview interaction | Preview `13c9fbd`, cloud Chrome | Street and skin controls rendered; no app error for this revision was recorded |
| Earlier local browser checks | Source `e7a81e5` and `51ce6b4` checkpoints | Chromium street desktop/phone, pullback, preview contract and benchmark correctness checks passed |

One earlier Apple run stopped on the preview provider's CarbonAds viewability-beacon access-control error. The harness now preserves that exact, narrowly identified hosting error in a separate evidence field; all application page errors, scene errors and canvas-taint checks remain fatal. The final run had no app or hosting-notice errors.

The general Linux browser job is still red in the separate native-phone WebKit audio test tracked by [hub #581](https://github.com/bomberJV/brandon-studio/issues/581). Its latest run passed redirected assets, Chromium street desktop/phone, WebKit street/figures and Chromium native-phone audio, then timed out in the initial native-WebKit playback wait. Earlier runs reached later scene-change playback waits. The logs do not establish the underlying audio cause. Apple's phone-audio check passed. The hub's required `test` check is the passing unit job.

These software Chromium and Apple-runner checks establish correctness and browser-engine coverage. They do not establish physical iPhone or RTX performance.

## Fine label scan

The missing PC range is closed: **961 samples, 530–770 at 0.25**, source `ad8381b`, viewport 1280 × 800, DPR 1.5. Actual canvas dimensions were 920.625 × 544 CSS pixels with a 1381 × 816 backing buffer. The legacy 853 × 533 analysis was also run; recorded geometry is authoritative.

All **18** remaining appearance flags were checked against preceding raw records. Every name was already present: 16 entered the analyzer's frame bounds and two crossed its ruler exclusion area. No additional label defect was confirmed. The original gum movement flag is absent after the fix. [The label review JSON](checks/hub-533/labels-review.json) records every flag and the before/after measurements.

The original scan job reported failure because its guard expected the optimized text-atlas hook. Fractional geometry produced x/y scales 1.50006783/1.5, so the facade legitimately used native Canvas2D. The complete scanner captured 16,681 native text calls. The original artifact is preserved unchanged. The corrected scanner intercepts the facade before its atlas/native decision, suppresses duplicates and reports both paths. A five-sample follow-up captured 80 facade calls, all native fallback, with no errors or duplicate Moon records. The full scan was not repeated just to turn that historical guard green.

## Whole-range pixel scans

All four conditions cover **0–1000 at step 1**, with no coverage gap or unresolved reviewed candidate.

| Condition | Distinct condition/width samples | Samples including overlaps | Ranked triplets reviewed |
| --- | ---: | ---: | ---: |
| Phone / day | 1,001 | 1,022 | 48 |
| Phone / night | 1,001 | 1,012 | 48 |
| PC / day | 1,001 | 1,045 | 111 |
| PC / night | 1,001 | 1,012 | 48 |
| Total | **4,004** | **4,091** | **255** |

There were zero recorded renderer errors and failed requests in these metadata-backed samples. The scans use the delivered `full=all` policy without forcing `gpu=on`, preserving the phone/Safari surface fallbacks, with documented software-context and level-0 pacing overrides. Sun/street clocks are fixed and reduced motion is enabled.

**Coverage is assembled across source checkpoints, not one run on the final source.** The local phone/day 0–500 prefix began at observed `e7a81e5`, before the ink fix, and its helper did not yet embed a SHA. It is baseline evidence. Remote prefixes and continuations identify their exact commits, including `ad8381b` and the `74b50c1` production checkpoint. Both final PC/day tails and the isolated skin verification use exact `dbc7f97`. Only recorded JSON samples count; stray images beyond a timed-out checkpoint do not.

[Combined coverage and provenance](checks/hub-533/pixel-coverage-combined.json) · [Findings](checks/hub-533/pixel-findings.json) · [Final tail run](https://github.com/bomberJV/scale-of-the-universe/actions/runs/47345377324)

The skin handover was the one confirmed new pixel defect and is fixed. Apparent gluon-field and Milky Way annotation losses were resolved with controlled alpha traces: real-time screenshots had skipped short fades. Other ranked changes matched ordinary zoom, projection, detail layers and shell crossfades. This is sampled evidence, not a proof about every unsampled frame or possible gesture.

## Skin handover verification

A clean detached checkout of `dbc7f9751703695731f9fa8adeb67ffb4bc325d5` recorded nine outward and nine reverse frames at 522.5–524.5, step 0.25. The previous global detail dip at 524 is absent. Both directions passed independent visual review without a rectangular missing-detail patch or plain-tone flash.

The cache continued working: painted tiles increased 64 → 98 outward and 64 → 88 in reverse; lacking returned to zero in both directions. The retained cache stayed at or below 64. Counters were read before screenshot requests, so they are progress evidence, not an atomic census of an image. Prefetch waiting can remain nonzero at the cap.

![Before and after the skin tile handover](checks/hub-533/skin-handover-before-after.png)

[Exact-source verification and counters](checks/hub-533/skin-handover-verification.json)

Separate controlled buffer comparisons of the skin-layer composition, captured before integration, differed by at most 2/255 per channel on phone at 10.4 cm and 7 cm and 3/255 on PC at 13 cm. Phone repeats were identical; PC repeat difference was at most 1/255. A 2.21 cm comparison was inconclusive because tiles were still arriving. Those comparisons explicitly compose software drawing buffers; they are not final-compositor or speed measurements. The tested phone layer used about 4.49 MB of raw RGBA storage; the main-frame ceiling permits up to 9.6 MB before implementation overhead.

## Durable evidence and reproduction

[Scan measurements archive](checks/hub-533/scan-measurements.zip) retains the Scale scan JSON, metadata, source provenance, ranking summaries and review records. The key skin comparison image and the compact reviews above are also stored with this report. Original Actions artifacts include candidate images and expire after three days. Development commands and scan options are in [the tools README](README.md).

## Remaining device work and limits

The Windows device bridge was unavailable in this chat. No software timing was substituted for the requested PC measurements. Brandon's visual approval is recorded; quantitative PC/iPhone measurements remain outstanding.

On the actual laptop, the linked benchmark runs 100 Mly, 1 Gly, 1 km, 5 km, 50 cm and 20 cm in three modes, twice in reverse mode order, with 20 samples per cell: 720 raw samples. Keep viewport and power settings fixed, run all comparisons and save the JSON. `scriptMs` is synchronous drawing time; `finishedMs` synchronizes the main canvas, wavelength strip and visible street underlay. It measures completed drawing buffers, not composition, display latency or FPS; the diagnostic reads themselves alter the pipeline. An ordinary `?fps` zoom sweep is a separate device check. A real iPhone sweep should also check forced survey-GPU stalls and tab reloads.

`lanes` and `sizes` remain excluded from `all` because of the appearance problems documented in the handoff. Native main-frame density does not make every intermediate renderer native: the city mesh still has two matching 1.5 caps. Raising only one causes repeated stale-render rejection; a consistent change could quadruple city pixels on a 3× phone and needs device evidence. Those limitations and the audio issue must not be represented as completed hardware acceptance.

The approved release proceeds through the Scale PR and a website release PR, preserving the site's current shared-file fixes, both homepage variants and its imported revision record. Hub #533 remains the place to record the outstanding device measurements and final deployment status.

## Release follow-up: captions, notes and website integration

[Scale PR #19](https://github.com/bomberJV/scale-of-the-universe/pull/19) follows the approved release with a focused correction for two captions covered by the phone sound control. The shared cosmic renderer accepts an optional control reservation and chooses a clear label/ring-caption position; the Scale caller caches the rectangle outside its draw loop. Existing homepage callers keep their empty reservation. The control placement and dense-star brightness are unchanged.

Exact source `99dba42` passed the focused Chromium check at slider 882 and 885.1, with sound inactive and active. All four captions had finite, fully on-canvas bounds and no control intersection. Across 42 painted transition frames, no captured caption above alpha 0.1 intersected the button. Eight stable redraws added zero canvas/control layout reads. Desktop placement and the original homepage call signature passed. These sampled results do not establish every possible gesture. [Measurements and source verification](checks/hub-533/sound-labels-review.json).

The “Each dot” note now explains that the optional soft-dot widths encode luminosity rather than physical galaxy diameter. Three new building-pack comments use American spelling; identifiers are unchanged. The website port preserves its separate notes and passed all 11 focused Scale/homepage checks after the caption fix. Its final database and release checks are recorded in [Website PR #593](https://github.com/bomberJV/brandon-studio/pull/593).

The updated immutable [full-detail preview](https://rawcdn.githack.com/bomberJV/scale-of-the-universe/b380e68a6d852fb931c4b702017a79d025252866/scale/phone.html?full=all) and [device benchmark](https://rawcdn.githack.com/bomberJV/scale-of-the-universe/b380e68a6d852fb931c4b702017a79d025252866/tools/dev/benchmark.html?entry=phone) are built from `99dba42`. The [follow-up Apple workflow](https://github.com/bomberJV/scale-of-the-universe/actions/runs/47353036571) includes the new caption regression. The earlier whole-range scans above remain explicitly tied to their recorded checkpoints.
