# particle rendering and embed integration

Source review at `87e9979`, November 16, 2026. No runtime changes. The eventual embed API is an input to evaluate, not a contract this site should dictate.

## ownership and lifetime

`Layout.astro` persists `Shell` across Astro navigations. Its `Background` mounts `ParticlesContainer`, which dynamically imports `main.ts` and creates one `ParticleSystem`. `PlyrFmPlayer` is a sibling in the same persistent shell. Its iframe mounts after the first expansion, remains mounted when minimized, and changes `src` on selection. It currently has no message subscription or iframe ref.

`ParticleSystem` owns the store, simulation, renderers, input and animation loop. React does not render individual particles. Shapes and mouse flourishes use a separate Canvas 2D overlay. `ParticlesContainer` carries body-mounted controls across Astro body swaps.

Prefer a subscription attached to the actual iframe lifetime, with a small adapter feeding transient state to the running system. Handle iframe navigation, late particle initialization, and unavailable capabilities. Do not put high-frequency measurements in React state. `stop()` currently only cancels RAF; it is not a full destructor for the system's listeners. New subscriptions need their own explicit cleanup.

## rendering paths

| path | live particle state | drawing |
| --- | --- | --- |
| WebGPU | GPU moving buffer: position, velocity, stable ID and color | WGSL instanced four-vertex discs, indirect line drawing, offscreen target and final premultiplication blit |
| wasm + WebGL | Zig `MultiArrayList`; JS typed arrays view wasm memory | three.js points with a custom disc shader; separate additive line segments |
| wasm + Canvas 2D | same wasm state | flat circles batched by palette color; lines batched by rounded opacity |

Startup loads wasm first, then tries WebGPU, then dynamically imports three.js. `?gpu=0` skips WebGPU. Canvas 2D is the initial/fallback renderer. Without wasm, particles remain static.

GPU and WebGL discs use solid palette color, a small inner brightness lift and an antialiased edge. Lines draw underneath, blending 70% endpoint color with the connection tint and using additive blending. Canvas fallback uses flat colors and base-tint lines. There is no temporal trail or bloom pass in these renderers. Physics coordinates are CSS pixels; GPU/WebGL rendering accounts for device pixel ratio.

CPU rendering uploads live positions every frame, and colors/radii when `store.version` changes. GPU `sync()` uploads new particles and changed static fields; it does not update existing moving positions from JS. GPU dye colors persist unless `colorVersion` requests a recolor. Altering `store.vx` from an embed callback therefore does not implement a cross-backend effect.

## frame and physics order

`ParticleSystem.animate()` clamps elapsed time to 0–100 ms and reloads base settings each frame. `WasmPhysics.configure()` supplies settings, shapes and mouse inputs for both backends.

CPU: `physics.zig.step()` rebuilds the grid, accumulates pair/connection work, wall forces and mouse forces, then integrates particles and resolves shapes. It performs one step per animation frame. Positions advance by `velocity * dt_seconds * 60`, so velocity follows the existing nominal-60-Hz convention, not plain pixels/second.

GPU: Zig packs one uniform block and chooses 1–6 substeps. Each substep runs count → scan → scatter → step → clamp. Scatter assembles the sorted input buffer; step writes updated motion to the moving buffer. Rendering reads the sorted input of the final substep, so the visible positions precede that final integration. This matters when measuring response latency. The same uniform block is used for every substep; a new impulse field cannot simply mean “apply once” without additional handling.

Only 16 bytes of GPU statistics are asynchronously read back, for rest detection and line budgeting. Live particle positions are not read back. Device-loss fallback resumes from the CPU store, which is not a current snapshot of GPU motion. Avoid promising continuous trajectories across fallback.

## sleep and external input

Rest detection requires 120 qualifying checks with mean speed below 0.03 and no active mouse force; the wake threshold is 0.06. These are checks, not a guaranteed two seconds. GPU checks arrive asynchronously and cap each particle's speed contribution at 40 before summing.

Once settled and the overlay/editor is inactive, RAF stops. `wake()` clears Zig rest state and GPU rest state, resets elapsed-time history on a sleeping loop, and schedules a frame. Consequently, new audio must wake from outside RAF. A continuous force must prevent premature sleep while active; paused/stale/silent input should decay and permit settling. Account for an older GPU stats result arriving after a wake. Do not blindly call `wake()` on every zero-valued sample, which would continually reset the calm streak.

## integration choices after the API arrives

First inspect actual capability, timestamps, update cadence and lifecycle. A small level/band signal is enough for a first force experiment. Do not require beats, PCM, downloadable artifacts or a particular spectrum format. Playback state alone can synchronize a demonstrative animation, but cannot establish that motion follows measured audio energy.

For physical motion, add bounded transient input beside mouse/settings in the wasm bridge, implement its force in both CPU physics and GPU `step.wgsl`, and pack GPU uniforms in `gpu.zig`. Keep it independent of actual pointer state: simulating a mouse press would also affect dye painting, hold duration, release multipliers and overlays.

For a cosmetic experiment, use renderer uniforms (and a corresponding Canvas fallback) for brightness or apparent size. Do not animate `AVERAGE_PARTICLE_SIZE` casually: it changes mass as well as radius. Settings updates also recompute particle properties, bump upload versions and schedule URL writes. A renderer-only size adjustment must be described as visual, since collision radius would stay fixed.

If adding GPU uniform fields, update the Zig/WGSL layouts, TS `U_SIZE`, offset-sensitive reads and layout tests together. Rebuild both committed wasm binaries. A renderer-only uniform belongs to the separate `R` layout instead.

Verification for implementation: synthetic signal replay, bounded forces, frame-rate/substep independence, wake/silence, CPU (`?gpu=0`) and GPU behavior, actual shipped embed pause/seek/reload, persistent navigation and mouse coexistence. Existing deterministic spawning and wasm preview tests offer fixture patterns. Run lint/build and relevant Bun/Zig tests when code changes; this source review did not change executable code or claim browser verification.
