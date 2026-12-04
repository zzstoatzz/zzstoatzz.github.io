import { face, type Doodle, type Stroke } from './doodle';

// little drawings for the /work page's sections that have no logo of their own,
// in doodl's palette on its 1024 canvas.
// colored shapes carry the faces, so the ink stays visible on the dark page.

const BLUE = '#1c7ed6';
const PINK = '#e64980';
const GREEN = '#2f9e44';
const ORANGE = '#f08c00';

const blob = (cx: number, cy: number, r: number, color: string): Stroke => ({
    color,
    size: 2 * r,
    points: [
        [cx, cy],
        [cx + 1, cy + 1],
    ],
});

// a fat round-capped line: reads as a rounded block
const slab = (x0: number, y0: number, x1: number, y1: number, width: number, color: string): Stroke => ({
    color,
    size: width,
    points: [
        [x0, y0],
        [x1, y1],
    ],
});

// a filled rounded box centred at (cx, cy)
const box = (cx: number, cy: number, w: number, h: number, r: number, color: string): Stroke => {
    const [x0, y0, x1, y1] = [cx - w / 2, cy - h / 2, cx + w / 2, cy + h / 2];
    const k = 0.45 * r;
    return {
        color,
        fill: true,
        d:
            `M ${x0 + r} ${y0} L ${x1 - r} ${y0} C ${x1 - k} ${y0} ${x1} ${y0 + k} ${x1} ${y0 + r} ` +
            `L ${x1} ${y1 - r} C ${x1} ${y1 - k} ${x1 - k} ${y1} ${x1 - r} ${y1} ` +
            `L ${x0 + r} ${y1} C ${x0 + k} ${y1} ${x0} ${y1 - k} ${x0} ${y1 - r} ` +
            `L ${x0} ${y0 + r} C ${x0} ${y0 + k} ${x0 + k} ${y0} ${x0 + r} ${y0} Z`,
    };
};


export const DOODLES = {
    apps: {
        name: 'apps',
        strokes: [
            slab(650, 230, 650, 640, 60, BLUE),
            { color: BLUE, d: 'M 650 230 C 770 270 830 340 810 450', taper: [[0, 60], [1, 28]] },
            blob(500, 680, 190, PINK),
            ...face(500, 680, 190),
            blob(260, 300, 24, ORANGE),
            blob(320, 200, 16, GREEN),
        ],
    },
    talks: {
        name: 'talks',
        strokes: [
            { color: GREEN, d: 'M 380 600 C 360 720 300 790 220 830', taper: [[0, 120], [1, 30]] },
            box(512, 450, 660, 440, 180, GREEN),
            ...face(512, 450, 200, true),
        ],
    },
} satisfies Record<string, Doodle>;
