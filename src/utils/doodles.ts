import { face, type Doodle, type Stroke } from './doodle';

// one little drawing per section of the /work page, in doodl's palette on its
// 1024 canvas. projects use their own favicons; these are for the sections.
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

const line = (d: string, size: number, color: string): Stroke => ({ color, d, size });

export const DOODLES = {
    python: {
        name: 'python',
        strokes: [
            {
                color: BLUE,
                d: 'M 690 400 C 640 540 360 460 330 620 C 300 780 560 820 800 770',
                taper: [[0, 120], [0.6, 100], [1, 24]],
            },
            line('M 830 300 L 900 300 L 935 265 M 900 300 L 935 335', 18, PINK),
            blob(700, 300, 140, BLUE),
            ...face(700, 300, 140, true),
            blob(220, 300, 26, ORANGE),
            blob(300, 210, 18, ORANGE),
        ],
    },
    atproto: {
        name: 'atproto',
        strokes: [
            { color: GREEN, d: 'M 80 260 C 250 180 400 340 560 260 C 720 180 860 340 950 260', taper: [[0, 30], [0.5, 70], [1, 30]] },
            { color: BLUE, d: 'M 80 800 C 250 720 400 880 560 800 C 720 720 860 880 950 800', taper: [[0, 30], [0.5, 70], [1, 30]] },
            line('M 700 530 L 840 440 L 840 620 Z', 60, ORANGE),
            slab(420, 530, 610, 530, 240, ORANGE),
            ...face(470, 530, 150, true),
            blob(220, 470, 22, BLUE),
            blob(190, 400, 15, BLUE),
        ],
    },
    tooling: {
        name: 'tooling',
        strokes: [
            slab(420, 160, 420, 320, 60, ORANGE),
            slab(604, 160, 604, 320, 60, ORANGE),
            { color: BLUE, d: 'M 512 740 C 512 880 700 860 840 930', taper: [[0, 54], [1, 28]] },
            box(512, 500, 400, 460, 90, GREEN),
            ...face(512, 500, 190, true),
        ],
    },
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
