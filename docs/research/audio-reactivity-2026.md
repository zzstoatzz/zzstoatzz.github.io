# audio reactivity research

Investigated November 16, 2026. Related player work: [plyr.fm #2744](https://github.com/zzstoatzz/plyr.fm/issues/2744). This is a research and experiment plan, not a shipped feature or a settled API.

## recommendation

Keep the existing Zig/wasm and WebGPU simulation. Give it a small, timestamped stream of audio features and let this site decide how those features become forces. Start with continuous energy and discrete onsets; evaluate musical beat tracking separately. Compare live measurements with precomputed features using the same consumer.

The useful modern capabilities are audio-thread processing, offline musical analysis, explicit playback clocks, and GPU simulation. None requires putting a model in every visitor's browser. A large particle-count demo is not evidence that its music analysis is accurate.

## GitHub survey

Read repository documentation and GitHub metadata for the projects below; inspected selected implementation files where noted. No packages, models, or audio corpora were installed, and no benchmark or perceptual listening test was run. Activity dates are the repository's `pushed_at` at inspection, not release dates or quality ratings.

| project | activity | useful evidence and role |
| --- | --- | --- |
| [audioMotion-analyzer](https://github.com/hvianna/audioMotion-analyzer) | July 2026 | Established spectrum visualization reference, including frequency-band energy queries. Useful for inspecting the signal independently of our particles. AGPL-3.0. |
| [Meyda](https://github.com/meyda/meyda) | July 2024 | Feature extraction reference. Its current `src/meyda-wa.ts` still uses `createScriptProcessor`; do not assume its live adapter is an AudioWorklet because a 2026 demo uses it. MIT. |
| [realtime-bpm-analyzer](https://github.com/dlepaux/realtime-bpm-analyzer) | November 2026 | Worklet-based browser analysis and a decoded-PCM entry point for Node/Bun. Candidate for comparing online tempo estimation with offline analysis. Tempo candidates alone do not specify beat phase. Apache-2.0. |
| [beatfinder](https://github.com/MrEricSir/beatfinder) | October 2026 | Source distinguishes raw peaks, predicted beats, downbeats, and harmonic-change events. Uses Meyda plus realtime-bpm-analyzer. Its predicted grid uses timers and a four-tick downbeat heuristic; useful experimental reference, not established general-meter ground truth. MIT. |
| [cymatic](https://github.com/coreyepstein/cymatic) | June 2026 | Separates DSP features and renderers, with offline sampling and tests. Source has positive spectral flux, short/long energy, and tempo estimates. Its onset detector uses frame-count refractory periods and its tempo estimator folds median inter-onset intervals into a BPM range. Borrow the separation; independently evaluate timing and rhythm assumptions. MIT. |
| [voice-garden](https://github.com/Lyrapower/voice-garden) | October 2026 | Relevant particle demo. Inspected `AudioCapture.ts`: its `beat` is a thresholded RMS rise with a callback-count hold, not a measured musical beat grid. The worklet recorder does not make the Meyda analysis worklet-based. MIT. |
| [audio-reactive-particle-field](https://github.com/zhisandesu/audio-reactive-particle-field) | August 2026 | Renderer reference with 48 logarithmic spectrum bands and shader-driven particles. Documentation reviewed; runtime and analysis quality not verified. MIT. |
| [BBC audiowaveform](https://github.com/bbc/audiowaveform), [Peaks.js](https://github.com/bbc/peaks.js), [wavesurfer.js](https://github.com/katspaugh/wavesurfer.js) | August 2025 / October 2026 / November 2026 | References for reusable waveform artifacts and consumers. Wavesurfer documents predecoded peaks for large files. Waveform min/max data does not preserve enough spectral information to recover bass energy or musical beats. Respectively GPL-3.0 / LGPL-3.0 / BSD-3-Clause. |
| [Essentia.js](https://github.com/MTG/essentia.js) | December 2025 | Broad music analysis through WebAssembly. A useful comparison implementation if simple features prove insufficient; assess payload, computation, and AGPL-3.0 before adopting. |
| [Beat This!](https://github.com/CPJKU/beat_this) | May 2026 | Research-backed offline beat/downbeat model, with Python/PyTorch inference. Candidate for an offline comparison, not an initial browser dependency. Repository code is MIT; inspect model terms separately before deployment. |
| [All-In-One](https://github.com/mir-aidj/all-in-one) | May 2024 | Predicts beats, downbeats, tempo, and musical section boundaries/labels. Interesting later for gradual changes across a song; substantially different scope from an energy envelope. Repository code is MIT; dependencies and weights require their own review. |

Implementation snapshots inspected: Meyda `ecf256616d43292c82cbf96e60a91b19ca10eb64`; beatfinder `fa9e2b940fbdb5a788227c46829b5846ab2a267c`; cymatic `217f285645914866df7ca685a7194308a42fd430`; voice-garden `36511832137c4c8b28a08a80e1bc9e42e8731857`. These are observations about mechanisms, not upstream bug reports.

## signals to distinguish

- **Energy:** RMS and frequency-band power. Suitable for sustained forces. Preserve an absolute silence floor; aggressive normalization can make quiet noise drive large motion.
- **Onsets:** sudden positive changes in spectral energy. Suitable for short impulses. A snare fill can contain many onsets between beats.
- **Beat phase:** estimated recurring musical pulse. Suitable for anticipatory periodic motion, with uncertainty and half/double-tempo ambiguity made explicit. Permit no reliable estimate.
- **Structure:** changes across phrases and sections. Potentially useful for slowly varying flow patterns, but a guessed verse/chorus label should not abruptly reset the simulation.

Experiment with defined Hz bands rather than percentages of FFT bins. For physical power estimates, convert decibel spectra to linear power before aggregation; byte-scaled display spectra are not calibrated linear magnitudes. Compare a fast onset path with slower energy envelopes. Use attack/release time constants in seconds: `alpha = 1 - exp(-dt / tau)`, selecting the attack or release constant according to direction. Reset or deliberately reinitialize detector history on seeks and track changes.

Initial experimental ranges, not API requirements: 6–12 log-spaced bands, 10–20 ms onset hops, and continuous features sampled at 25–50 Hz with interpolation at render time. A 20 Hz artifact has 50 ms frame spacing; separately timestamped onset events avoid quantizing every transient to that grid. Evaluate resolution before freezing a format.

## clocks and execution

An AudioWorklet runs custom processing on the audio rendering thread; use fixed sample windows/hops for onset detection rather than depending on `requestAnimationFrame`. Keep its work bounded, reuse buffers, and transmit compact feature frames rather than continuous PCM. An `AnalyserNode` remains sufficient for a first diagnostic experiment. [AudioWorklet documentation](https://developer.mozilla.org/en-US/docs/Web/API/AudioWorklet)

Render against playback time, not message arrival. In a Web Audio path, `getOutputTimestamp()` relates audio-context time to performance time; `outputLatency` estimates output latency. These do not automatically provide a media-element seek-aware timeline or solve Bluetooth/display synchronization. Explicitly map media position, rate, and discontinuities; test speaker and headphone output. [Output timestamps](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/getOutputTimestamp), [output latency](https://developer.mozilla.org/en-US/docs/Web/API/AudioContext/outputLatency)

For embeds, negotiate timestamp semantics and account for different documents' time origins. Anchor position to a shared time reference, bound extrapolation, and stop it on buffering/pause. Sequence discrete events; do not reapply one onset on every GPU substep. Discard obsolete events after seeking or returning from a hidden tab.

Precomputed analysis plus playback events is especially attractive here: it avoids analyzing a second copy of the track and can work without rerouting the audible element through Web Audio. Live analysis remains useful for unknown streams or responding to actual effects. The producer must distinguish these sources and specify whether analysis is before or after gain/EQ.

## particle-side experiments

Use the existing engine, initially with synthetic feature traces and fixed initial particles. Keep these separate from player integration and saved presets.

1. **Breathing field:** bounded band-energy-driven expansion/contraction around a fixed region. Test whether a slow envelope preserves the crowd's character.
2. **Traveling impulse:** onset launches a finite-width radial force wave. Compare with an instantaneous global kick; the traveling wave gives particles a spatially coherent response.
3. **Flow:** energy controls a smooth rotational or curl-like field. Compare constant spatial structure with slow evolution. Avoid independent random kicks per particle per frame.

Continuous force integrates with timestep; a discrete impulse is consumed once. Keep damping positive and cap injected energy. Do not use audio to change particle count, interaction radius, or species seed in the first comparison: those confound response quality with topology/cost changes.

The frame loop currently stops when physics settles. Audio input must independently wake it, and silence must let it sleep again. Feed the same measurements to Zig CPU and GPU uniforms; avoid GPU readback or per-particle JS updates. Keep `gpu.zig` and `common.wgsl` layouts aligned. Audio modulation should not write settings or URL state each frame.

## evaluation before integration

First validate known signals: silence, amplitude steps, isolated clicks, regular pulses, a syncopated pattern, two band-limited tones, and a sustained tone. Then compare the same short user-owned/licensed excerpts across percussion, ambient, acoustic music, speech, and changing tempo. Do not infer accuracy from a synthetic four-on-the-floor demo alone.

Replay feature traces at 30/60/120 Hz render rates and with dropped frames. Check equal event counts and comparable injected energy, no burst of stale impulses after a seek, bounded velocities, and eventual settling during silence. CPU/GPU trajectories need not be bit-identical, but response magnitudes and timing should agree within defined tolerances.

For each mapping, compare against shuffled event timestamps and an energy-only baseline: does the synchronized version actually feel better? Inspect signal plots separately from the animation. Record perceptual preference, event timing, frame-time overhead, and failure cases. Only add beat tracking if it improves this comparison.

Model inference or corpus analysis belongs on CI/cloud/Heavypad, not this laptop. No model execution was needed for this research. The next concrete deliverable is a small isolated replay experiment with one motion mapping and observable timing, followed by a second consumer once plyr's experimental interface exists.
