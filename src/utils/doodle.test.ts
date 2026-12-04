import { describe, expect, test } from 'bun:test';
import { face, samplePath, shapes } from './doodle';
import { DOODLES } from './doodles';

describe('samplePath', () => {
    test('reads lines and curves into points', () => {
        const [path] = samplePath('M 0 0 L 10 0 C 10 10 20 10 20 0', 4);
        expect(path[0]).toEqual([0, 0]);
        expect(path[1]).toEqual([10, 0]);
        expect(path).toHaveLength(6);
        expect(path[path.length - 1]).toEqual([20, 0]);
    });

    test('splits subpaths and closes them', () => {
        const paths = samplePath('M 0 0 L 5 5 Z M 9 9 L 10 10');
        expect(paths).toHaveLength(2);
        expect(paths[0][paths[0].length - 1]).toEqual([0, 0]);
    });
});

describe('shapes', () => {
    test('a tapered stroke becomes one closed fill', () => {
        const [shape] = shapes({ name: 't', strokes: [{ color: '#000', d: 'M 0 0 L 100 0', taper: [[0, 10], [1, 30]] }] });
        expect(shape.kind).toBe('fill');
        expect(shape.d.endsWith('Z')).toBe(true);
    });

    test('a dot becomes a round line', () => {
        const [shape] = shapes({ name: 'd', strokes: [{ color: '#000', size: 40, points: [[5, 5], [6, 6]] }] });
        expect(shape).toEqual({ kind: 'line', d: 'M 5 5 L 6 6', color: '#000', width: 40 });
    });

    test('a face is two eyes, two shines and a smile', () => {
        expect(face(0, 0, 100)).toHaveLength(5);
        expect(face(0, 0, 100, true)).toHaveLength(7);
    });
});

describe('the project doodles', () => {
    test('stay on the 1024 canvas', () => {
        for (const doodle of Object.values(DOODLES)) {
            for (const stroke of doodle.strokes) {
                const pad = stroke.fill ? 0 : (stroke.size ?? Math.max(...(stroke.taper ?? [[0, 0]]).map(([, w]) => w))) / 2;
                const points = stroke.points ?? samplePath(stroke.d ?? '').flat();
                for (const [x, y] of points) {
                    expect(Math.min(x, y) - pad).toBeGreaterThanOrEqual(0);
                    expect(Math.max(x, y) + pad).toBeLessThanOrEqual(1024);
                }
            }
            expect(shapes(doodle).length).toBeGreaterThan(0);
        }
    });
});
