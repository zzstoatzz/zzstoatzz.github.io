# audio response experiment

Enable **particle settings → experimental → react to music**, then open ♪ and
play a track. The option defaults off and travels with shared looks and presets.
It composes with the existing settings; it does not select a special preset.

The first enable switches this player's iframe to `next.plyr.fm` with
`analysis=live`, which reloads it. Subsequent disabling and enabling only
unsubscribe and resubscribe: native playback remains owned by the iframe.
The ordinary player stays on `plyr.fm` unless the experiment has been enabled.

## contract and mapping

The wire parser is vendored from plyr.fm #2750, merge
`07efc3f89532401fe3abce6dbc00d2ef52d2b9ab`, because no client package is published.
Protocol documentation lives in that repository at
`docs/internal/frontend/next-embed-events.md`. Updates require reviewing that
owner's contract; the site does not add particle semantics to the embed API.

Messages must match the exact frame, Next origin, subscription and increasing
sequence. Observation is requested at 10 Hz, with a finite hydration retry.
Source/revision/seek changes reset the envelope. Paused, hidden or unavailable
measurements clear it, and packets older than 500 ms cannot drive particles.
Loss of packets releases the envelope rather than holding the last force.

The first mapping uses linear RMS, square-root compressed and capped at one,
with a 45 ms attack and 180 ms release. The three delivered bands are validated
but not used yet. These observations are not a sample-accurate beat clock.
The envelope blends velocity toward a smooth circulating field (at most two
nominal pixels per tick on either axis), after ordinary forces and drag and
before walls and obstacle collisions. The blend is exponential in elapsed time,
so it cannot accumulate unbounded audio acceleration at zero drag. CPU and GPU
use the same field. Colors, radii, masses, mouse state and saved force settings
are untouched. Zero envelope bypasses the calculation entirely.

Only supported desktop Chromium without touch input currently supplies live
measurements. Other browsers and tracks with unavailable capture retain native
playback and normal particle physics; the player explains the status. This is
not mobile playback/capture certification.

## verification (2026-11-16)

- Bun tests: parser/envelope replay, stale/missing packets, pause, unavailable,
  seek/source/reset, plus 2,000 generated measurement inputs with seed 2744.
- Both wasm builds: 81 combinations each of color mode, drag, gravity and
  attraction, finite/bounded positions, and disabled/invalid audio neutrality.
- Mutation calibration: removing expiry in a disposable source copy fails the
  stale-packet regression with level 0.8 instead of zero.
- CPU-only local microbenchmark, 1,500 particles, six alternating 120-frame
  rounds: warmed frame cost about 0.074 ms off and 0.147 ms on. This measures
  physics without connections, not rendering, network or whole-page frame time.
- Browser: live Next radio handshake and listening status on the WebGPU path,
  species enabled, off/on without iframe replacement, pause status; desktop
  and 390px layout inspection. No console errors during that flow.

These are bounded checks, not exhaustive configuration coverage. Physical mobile
capture is intentionally unavailable upstream. Detailed rendering and initial
API research are in the adjacent research documents.

The final static-build browser check also exercised CPU/WebGL (`gpu=0`) with
dye and live Next radio. It reached the listening state and rendered without
new errors. A development-only dynamic-import failure while running builds
alongside the Vite server did not reproduce with the static build.
