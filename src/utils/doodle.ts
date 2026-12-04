// renders doodl-style drawings (the same stroke format the atproto-docs site keeps
// in site/doodles/*.json) into plain svg shapes, so the page needs no network.
//
// a stroke is one of:
//   { color, d, taper }   a path whose width follows the taper stops [t, width]
//   { color, d, size }    a path with one width
//   { color, size, points } a dot (or a short dab) between two points
//   { color, d, fill }    a closed path, filled (not in doodl itself; used for
//                         the rounded boxes that pages, screens and blocks need)

export type Point = [number, number];

export interface Stroke {
    color: string;
    d?: string;
    size?: number;
    taper?: [number, number][];
    points?: Point[];
    fill?: boolean;
}

export interface Doodle {
    name: string;
    strokes: Stroke[];
}

export type Shape =
    | { kind: 'fill'; d: string; color: string }
    | { kind: 'line'; d: string; color: string; width: number };

const INK = '#212529';

// a face like the atproto-docs doodles: two eyes with highlights and a smile,
// sized to a dot of radius r centred at (cx, cy)
export function face(cx: number, cy: number, r: number, blush = false): Stroke[] {
    const eye = 0.34 * r;
    const shine = 0.1 * r;
    const dx = 0.38 * r;
    const dot = (x: number, y: number, size: number, color: string): Stroke => ({
        color,
        size,
        points: [
            [x, y],
            [x + size * 0.03, y + size * 0.03],
        ],
    });
    const smileY = cy + 0.29 * r;
    const half = 0.2 * r;
    const strokes: Stroke[] = [
        dot(cx - dx, cy, eye, INK),
        dot(cx + dx, cy, eye, INK),
        dot(cx - dx - 0.05 * r, cy - 0.065 * r, shine, '#ffffff'),
        dot(cx + dx - 0.05 * r, cy - 0.065 * r, shine, '#ffffff'),
        {
            color: INK,
            size: 0.14 * r,
            d: `M ${cx - half} ${smileY} C ${cx - half / 2} ${smileY + 0.18 * r} ${cx + half / 2} ${smileY + 0.18 * r} ${cx + half} ${smileY}`,
        },
    ];
    if (blush) {
        const by = cy + 0.18 * r;
        const bw = 0.27 * r;
        strokes.push(
            { color: '#e64980', size: bw, points: [[cx - 0.68 * r, by], [cx - 0.55 * r, by]] },
            { color: '#e64980', size: bw, points: [[cx + 0.55 * r, by], [cx + 0.68 * r, by]] },
        );
    }
    return strokes;
}

// split "M 1 2 C 3 4 5 6 7 8 L 9 10 Z" into subpaths of sampled points
export function samplePath(d: string, steps = 24): Point[][] {
    const tokens = d.match(/[MLCZ]|-?\d*\.?\d+/gi) ?? [];
    const paths: Point[][] = [];
    let current: Point[] = [];
    let start: Point = [0, 0];
    let pen: Point = [0, 0];
    let i = 0;
    const num = () => Number(tokens[i++]);

    while (i < tokens.length) {
        const cmd = tokens[i++].toUpperCase();
        if (cmd === 'M') {
            if (current.length) paths.push(current);
            pen = [num(), num()];
            start = pen;
            current = [pen];
        } else if (cmd === 'L') {
            pen = [num(), num()];
            current.push(pen);
        } else if (cmd === 'C') {
            const c1: Point = [num(), num()];
            const c2: Point = [num(), num()];
            const end: Point = [num(), num()];
            const from = pen;
            for (let s = 1; s <= steps; s++) {
                const t = s / steps;
                const u = 1 - t;
                current.push([
                    u * u * u * from[0] + 3 * u * u * t * c1[0] + 3 * u * t * t * c2[0] + t * t * t * end[0],
                    u * u * u * from[1] + 3 * u * u * t * c1[1] + 3 * u * t * t * c2[1] + t * t * t * end[1],
                ]);
            }
            pen = end;
        } else if (cmd === 'Z') {
            current.push(start);
            pen = start;
        } else {
            break;
        }
    }
    if (current.length) paths.push(current);
    return paths;
}

function widthAt(taper: [number, number][], t: number): number {
    if (t <= taper[0][0]) return taper[0][1];
    for (let k = 1; k < taper.length; k++) {
        const [t1, w1] = taper[k];
        const [t0, w0] = taper[k - 1];
        if (t <= t1) return w0 + ((w1 - w0) * (t - t0)) / (t1 - t0 || 1);
    }
    return taper[taper.length - 1][1];
}

const fmt = (n: number) => Math.round(n * 10) / 10;

// a filled outline whose width follows the taper, with round ends
function taperedOutline(points: Point[], taper: [number, number][]): string {
    const lengths = [0];
    for (let k = 1; k < points.length; k++) {
        const [x0, y0] = points[k - 1];
        const [x1, y1] = points[k];
        lengths.push(lengths[k - 1] + Math.hypot(x1 - x0, y1 - y0));
    }
    const total = lengths[lengths.length - 1] || 1;
    const left: Point[] = [];
    const right: Point[] = [];
    points.forEach(([x, y], k) => {
        const [ax, ay] = points[Math.max(0, k - 1)];
        const [bx, by] = points[Math.min(points.length - 1, k + 1)];
        const len = Math.hypot(bx - ax, by - ay) || 1;
        const nx = -(by - ay) / len;
        const ny = (bx - ax) / len;
        const half = widthAt(taper, lengths[k] / total) / 2;
        left.push([x + nx * half, y + ny * half]);
        right.push([x - nx * half, y - ny * half]);
    });
    const startR = widthAt(taper, 0) / 2;
    const endR = widthAt(taper, 1) / 2;
    const [ex, ey] = right[right.length - 1];
    const [sx, sy] = left[0];
    return [
        `M ${fmt(left[0][0])} ${fmt(left[0][1])}`,
        ...left.slice(1).map(([x, y]) => `L ${fmt(x)} ${fmt(y)}`),
        `A ${fmt(endR)} ${fmt(endR)} 0 0 1 ${fmt(ex)} ${fmt(ey)}`,
        ...right
            .slice(0, -1)
            .reverse()
            .map(([x, y]) => `L ${fmt(x)} ${fmt(y)}`),
        `A ${fmt(startR)} ${fmt(startR)} 0 0 1 ${fmt(sx)} ${fmt(sy)}`,
        'Z',
    ].join(' ');
}

export function shapes(doodle: Doodle): Shape[] {
    return doodle.strokes.flatMap((stroke): Shape[] => {
        if (stroke.points) {
            const [[x0, y0], [x1, y1]] = [stroke.points[0], stroke.points[stroke.points.length - 1]];
            return [
                {
                    kind: 'line',
                    d: `M ${fmt(x0)} ${fmt(y0)} L ${fmt(x1)} ${fmt(y1)}`,
                    color: stroke.color,
                    width: stroke.size ?? 20,
                },
            ];
        }
        if (!stroke.d) return [];
        if (stroke.fill) return [{ kind: 'fill', d: stroke.d, color: stroke.color }];
        if (stroke.taper) {
            const taper = stroke.taper;
            return samplePath(stroke.d)
                .filter((pts) => pts.length > 1)
                .map((pts) => ({ kind: 'fill', d: taperedOutline(pts, taper), color: stroke.color }));
        }
        return [{ kind: 'line', d: stroke.d, color: stroke.color, width: stroke.size ?? 40 }];
    });
}
