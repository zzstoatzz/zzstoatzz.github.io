import { expect, test } from 'bun:test';
import { presetLook, settingsLook } from './look';

test('a preset links by its repo and record key', () => {
    expect(presetLook('at://did:plc:xbtmt2zjwlrfegqvch7fboei/io.zzstoatzz.physics.preset/3m2abc'))
        .toBe('https://look.zzstoatzz.io/did:plc:xbtmt2zjwlrfegqvch7fboei/3m2abc');
});

test('settings link as their query string', () => {
    expect(settingsLook('DRAG=0.17&COLOR_MODE=species')).toBe('https://look.zzstoatzz.io/?DRAG=0.17&COLOR_MODE=species');
});

test('the warmed image preserves the complete settings query and versions preset images too', async () => {
    const {cardUrl} = await import('./look');
    const settings = 'PARTICLE_COUNT=30000&GRAVITY=-73.5&CONNECTION_COLOR=%23ff6b6b';
    expect(cardUrl(settingsLook(settings))).toBe('https://look.zzstoatzz.io/card.png?' + settings + '&v=2');
    expect(cardUrl('https://look.zzstoatzz.io/did:plc:test/abc')).toBe('https://look.zzstoatzz.io/did:plc:test/abc/card.png?v=2');
});
