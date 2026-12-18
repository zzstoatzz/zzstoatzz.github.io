import { expect, test } from 'bun:test';
import { readFileSync } from 'node:fs';
import { DEFAULT_SETTINGS } from './config';
import { spawnParticle } from './particle';
import { ParticleStore } from './particleStore';
import { seeded } from './preview';
import { configureField, WasmPhysics } from './wasmPhysics';

test('a burst of repulsion leaves all four corners populated after the forces settle', async () => {
    const { w } = await WasmPhysics.fromBytes(readFileSync(new URL('./physics.wasm', import.meta.url)));
    const store = new ParticleStore();
    store.attach(w);
    const width = 390, height = 740;
    const settings = {
        ...DEFAULT_SETTINGS, PARTICLE_COUNT: 6000, AVERAGE_PARTICLE_SIZE: 0.55,
        INTERACTION_RADIUS: 110, ATTRACT: -4000, SMOOTHING_FACTOR: 0.04, CONNECTION_OPACITY: 0,
    };
    store.resize(settings.PARTICLE_COUNT);
    const random = seeded(4);
    w.seed(4);
    for (let i = 0; i < store.count; i++) {
        spawnParticle(store, i, random() * width, random() * height, settings, random);
    }
    configureField(w, settings, width, height, false);
    for (let i = 0; i < 30; i++) w.step(1000 / 60);
    configureField(w, { ...settings, ATTRACT: -400, SMOOTHING_FACTOR: 0.02, DRAG: 0.25 }, width, height, false);
    for (let i = 0; i < 90; i++) w.step(1000 / 60);

    const corners = [0, 0, 0, 0];
    let pinned = 0;
    for (let i = 0; i < store.count; i++) {
        const x = store.x[i], y = store.y[i];
        const d = Math.hypot(Math.min(x, width - x), Math.min(y, height - y));
        if (d < 5) pinned++;
        else if (d < 85) corners[Number(x > width / 2) + 2 * Number(y > height / 2)]++;
    }
    expect(pinned).toBeLessThan(20);
    expect(Math.min(...corners)).toBeGreaterThan(50);
});
