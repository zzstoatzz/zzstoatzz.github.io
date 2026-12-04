import { shapes, type Doodle as DoodleSpec } from '../utils/doodle';

// one doodl-style drawing as inline svg; decorative, so hidden from screen readers
export default function Doodle({ doodle, className }: { doodle: DoodleSpec; className?: string }) {
    return (
        <svg viewBox="0 0 1024 1024" className={className} aria-hidden="true" focusable="false">
            {shapes(doodle).map((shape, i) =>
                shape.kind === 'fill' ? (
                    <path key={i} d={shape.d} fill={shape.color} />
                ) : (
                    <path
                        key={i}
                        d={shape.d}
                        fill="none"
                        stroke={shape.color}
                        strokeWidth={shape.width}
                        strokeLinecap="round"
                        strokeLinejoin="round"
                    />
                ),
            )}
        </svg>
    );
}
