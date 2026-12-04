import { face, type Doodle, type Stroke } from './doodle';

// one little drawing per project, in doodl's palette on its 1024 canvas.
// colored shapes carry the faces, so the ink stays visible on the dark page.

const BLUE = '#1c7ed6';
const PINK = '#e64980';
const GREEN = '#2f9e44';
const ORANGE = '#f08c00';
const WHITE = '#f8f9fa';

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

const ring = (cx: number, cy: number, r: number, size: number, color: string): Stroke => {
    const k = 0.5523 * r;
    return line(
        `M ${cx} ${cy - r} C ${cx + k} ${cy - r} ${cx + r} ${cy - k} ${cx + r} ${cy} ` +
            `C ${cx + r} ${cy + k} ${cx + k} ${cy + r} ${cx} ${cy + r} ` +
            `C ${cx - k} ${cy + r} ${cx - r} ${cy + k} ${cx - r} ${cy} ` +
            `C ${cx - r} ${cy - k} ${cx - k} ${cy - r} ${cx} ${cy - r}`,
        size,
        color,
    );
};

const BOLT = 'M 790 110 L 690 300 L 820 300 L 700 500';
const SOFT: [number, number][] = [
    [0, 40],
    [0.5, 64],
    [1, 40],
];

export const DOODLES: Record<string, Doodle> = {
    fastmcp: {
        name: 'fastmcp',
        strokes: [blob(470, 590, 270, BLUE), ...face(470, 590, 270, true), line(BOLT, 70, ORANGE), blob(880, 190, 24, ORANGE)],
    },
    prefect: {
        name: 'prefect',
        strokes: [
            { color: PINK, d: 'M 270 300 C 440 240 600 260 750 330', taper: SOFT },
            { color: PINK, d: 'M 270 300 C 280 500 390 660 512 740', taper: SOFT },
            { color: PINK, d: 'M 750 330 C 730 500 640 650 512 740', taper: SOFT },
            blob(270, 300, 130, BLUE),
            ...face(270, 300, 130),
            blob(750, 330, 115, GREEN),
            ...face(750, 330, 115),
            blob(512, 740, 160, ORANGE),
            ...face(512, 740, 160, true),
        ],
    },
    mdxify: {
        name: 'mdxify',
        strokes: [
            box(512, 515, 440, 780, 60, WHITE),
            slab(380, 260, 640, 260, 40, BLUE),
            slab(380, 350, 600, 350, 40, BLUE),
            slab(380, 440, 660, 440, 40, BLUE),
            slab(380, 530, 520, 530, 40, GREEN),
            ...face(512, 720, 170, true),
        ],
    },
    'pretty-mod': {
        name: 'pretty-mod',
        strokes: [
            slab(512, 600, 512, 910, 110, ORANGE),
            { color: ORANGE, d: 'M 512 760 C 600 720 660 680 720 610', taper: [[0, 54], [1, 24]] },
            blob(320, 470, 150, GREEN),
            blob(704, 470, 150, GREEN),
            blob(512, 380, 270, GREEN),
            ...face(512, 400, 220, true),
        ],
    },
    raggy: {
        name: 'raggy',
        strokes: [
            blob(300, 140, 32, PINK),
            blob(520, 100, 26, GREEN),
            blob(730, 170, 30, ORANGE),
            blob(620, 240, 18, BLUE),
            box(512, 630, 400, 560, 90, BLUE),
            box(512, 320, 260, 80, 40, ORANGE),
            ...face(512, 640, 190, true),
        ],
    },
    pdsx: {
        name: 'pdsx',
        strokes: [
            box(512, 512, 780, 540, 70, BLUE),
            line('M 290 400 L 410 500 L 290 600', 60, WHITE),
            slab(480, 610, 630, 610, 60, WHITE),
            blob(800, 300, 26, PINK),
        ],
    },
    zat: {
        name: 'zat',
        strokes: [
            box(315, 780, 350, 200, 40, ORANGE),
            box(709, 780, 350, 200, 40, GREEN),
            box(512, 560, 350, 200, 40, BLUE),
            ...face(512, 560, 150, true),
            blob(820, 400, 26, PINK),
        ],
    },
    zds: {
        name: 'zds',
        strokes: [
            slab(690, 250, 690, 340, 64, ORANGE),
            box(512, 660, 440, 440, 40, GREEN),
            line('M 230 480 L 512 210 L 794 480', 80, ORANGE),
            ...face(512, 660, 200, true),
        ],
    },
    zlay: {
        name: 'zlay',
        strokes: [
            line('M 290 390 C 215 480 215 640 290 730', 44, BLUE),
            line('M 190 300 C 80 450 80 670 190 820', 44, BLUE),
            line('M 734 390 C 809 480 809 640 734 730', 44, BLUE),
            line('M 834 300 C 944 450 944 670 834 820', 44, BLUE),
            blob(512, 560, 180, PINK),
            ...face(512, 560, 180),
        ],
    },
    stream: {
        name: 'stream',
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
    'hegel-zig': {
        name: 'hegel-zig',
        strokes: [
            box(512, 512, 520, 520, 90, WHITE),
            blob(330, 330, 30, PINK),
            blob(694, 330, 30, PINK),
            blob(330, 694, 30, PINK),
            blob(694, 694, 30, PINK),
            ...face(512, 512, 160),
        ],
    },
    mcp: {
        name: 'mcp',
        strokes: [
            slab(420, 160, 420, 320, 60, ORANGE),
            slab(604, 160, 604, 320, 60, ORANGE),
            { color: BLUE, d: 'M 512 740 C 512 880 700 860 840 930', taper: [[0, 54], [1, 28]] },
            box(512, 500, 400, 460, 90, GREEN),
            ...face(512, 500, 190, true),
        ],
    },
    fastmzp: {
        name: 'fastmzp',
        strokes: [blob(470, 590, 260, ORANGE), ...face(470, 590, 260, true), line(BOLT, 70, BLUE), blob(880, 190, 24, BLUE)],
    },
    publex: {
        name: 'publex',
        strokes: [
            box(512, 540, 440, 640, 50, WHITE),
            box(512, 225, 180, 80, 30, ORANGE),
            slab(370, 380, 650, 380, 36, BLUE),
            slab(370, 470, 600, 470, 36, BLUE),
            { color: GREEN, d: 'M 360 620 L 470 730 L 700 520', taper: [[0, 48], [0.4, 76], [1, 48]] },
        ],
    },
    pmdeflate: {
        name: 'pmdeflate',
        strokes: [
            line('M 60 560 L 200 560', 50, ORANGE),
            line('M 140 490 L 210 560 L 140 630', 50, ORANGE),
            line('M 964 560 L 824 560', 50, ORANGE),
            line('M 884 490 L 814 560 L 884 630', 50, ORANGE),
            box(512, 560, 480, 240, 110, BLUE),
            ...face(512, 560, 160, true),
            blob(720, 380, 22, PINK),
        ],
    },
    'plyr.fm': {
        name: 'plyr.fm',
        strokes: [
            slab(650, 230, 650, 640, 60, BLUE),
            { color: BLUE, d: 'M 650 230 C 770 270 830 340 810 450', taper: [[0, 60], [1, 28]] },
            blob(500, 680, 190, PINK),
            ...face(500, 680, 190),
            blob(260, 300, 24, ORANGE),
            blob(320, 200, 16, GREEN),
        ],
    },
    typeahead: {
        name: 'typeahead',
        strokes: [
            slab(640, 640, 850, 850, 110, ORANGE),
            blob(430, 430, 205, BLUE),
            ring(430, 430, 235, 70, ORANGE),
            ...face(430, 430, 200, true),
        ],
    },
    'pub search': {
        name: 'pub search',
        strokes: [
            box(420, 500, 380, 620, 50, WHITE),
            slab(310, 320, 530, 320, 36, PINK),
            slab(310, 410, 500, 410, 36, PINK),
            slab(310, 500, 530, 500, 36, PINK),
            slab(740, 740, 870, 870, 90, ORANGE),
            blob(640, 640, 125, GREEN),
            ring(640, 640, 150, 55, ORANGE),
            ...face(640, 640, 120),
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
};
