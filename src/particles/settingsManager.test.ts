import { DEFAULT_SETTINGS, RANGES, SETTING_KEYS } from './config';
import { expect, test } from 'bun:test';
import { carriesSettings, queryOf, settingsFromQuery } from './settingsManager';

test('a shared link carries settings', () => {
    expect(carriesSettings('?COLOR_MODE=species&DRAG=0.15')).toBe(true);
    expect(carriesSettings('?PARTICLE_COUNT=3000')).toBe(true);
});

test('a plain visit, or one with only other params, does not', () => {
    expect(carriesSettings('')).toBe(false);
    expect(carriesSettings('?utm_source=bsky&gpu=0')).toBe(false);
});

test('a preset link carries a look too', () => {
    expect(carriesSettings('?preset=at%3A%2F%2Fdid%3Aplc%3Aabc%2Fio.zzstoatzz.physics.preset%2F3m2abc')).toBe(true);
});

test('a query string reads into known settings, clamped, dropping the rest', () => {
    expect(settingsFromQuery('PARTICLE_COUNT=6650&DRAG=0.17&COLOR_MODE=species&NOPE=1')).toEqual({
        PARTICLE_COUNT: 6650,
        DRAG: 0.17,
        COLOR_MODE: 'species',
    });
    expect(settingsFromQuery('PARTICLE_COUNT=999999&COLOR_MODE=plaid&DRAG=x')).toEqual({ PARTICLE_COUNT: 30000 });
});


test('both extremes of every numeric setting survive a complete look and preset round trip', () => {
    for (const key of SETTING_KEYS) {
        for (const value of [RANGES[key].min, RANGES[key].max]) {
            if (value === undefined) continue;
            const look = { ...DEFAULT_SETTINGS, [key]: value, SHAPES: 'c64ffda_0_0_120' };
            const query = queryOf(look);
            expect(settingsFromQuery(query)).toEqual(look);
            expect(queryOf(settingsFromQuery(query))).toBe(query);
        }
    }
});

test('counts are integral, malformed colors and infinite numbers do not reach the renderer', () => {
    expect(settingsFromQuery('PARTICLE_COUNT=500.5&GRAVITY=Infinity&PARTICLE_COLOR=bad')).toEqual({ PARTICLE_COUNT: 501 });
});
