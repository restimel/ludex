import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';

/*
 * Draws the images of the "Demo ex Machina" showcase package
 * (examples/demo-ex-machina) and writes its `assets` and `scenes` into
 * ludex.json. The zones are computed from the same coordinates as the
 * drawings, so a board can change without redrawing its zones by hand.
 * The rest of ludex.json (texts, sections) is not changed, except for French
 * typography: a no-break space before "?", "!", ":", ";" and inside « ».
 *
 *     node scripts/build-demo-ex-machina.ts
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../examples/demo-ex-machina');

type Lang = 'fr' | 'en';
type Text = Record<Lang, string>;

const PARCH = '#ecdfc0';
const PARCH_DARK = '#dccb9f';
const IRON = '#2e2925';
const INK = '#3a2f25';
const BRASS = '#a87a2e';
const BRASS_LIGHT = '#d9b062';
const COPPER = '#a45a2a';
const STEAM = '#8d8a84';
const ETHER = '#4a8fc9';
const DANGER = '#a8322d';
const FONT = 'Georgia, serif';

const TYPES = ['research', 'trade', 'build', 'produce', 'recruit', 'expedition'] as const;
type ActionType = (typeof TYPES)[number];

const TYPE_COLOR: Record<ActionType, string> = {
    research: '#3f7f73',
    trade: '#9a7124',
    build: '#a04f22',
    produce: '#55493f',
    recruit: '#74466f',
    expedition: '#33679a',
};

const GUILDS = [
    { name: 'FERRUM', color: '#a8322d' },
    { name: 'CUPRUM', color: '#2f5d8a' },
    { name: 'ARGENTUM', color: '#3f7d3a' },
    { name: 'AURUM', color: '#c08a1e' },
    { name: 'PLUMBUM', color: '#5b5560' },
];

/* --- Drawing helpers --- */

function escapeXml(text: string): string {
    return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

function svg(width: number, height: number, body: string): string {
    return (
        `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" ` +
        `viewBox="0 0 ${width} ${height}" font-family="${FONT}">\n${body}\n</svg>\n`
    );
}

function text(
    x: number,
    y: number,
    content: string,
    size: number,
    fill = INK,
    extra = 'text-anchor="middle"',
): string {
    return `<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" ${extra}>${escapeXml(content)}</text>`;
}

/** A label in capitals, spaced like the engraving on a brass plate. */
function plate(x: number, y: number, content: string, size = 22, fill = INK): string {
    return text(
        x,
        y,
        content,
        size,
        fill,
        'text-anchor="middle" letter-spacing="3" font-weight="bold"',
    );
}

function round(value: number): number {
    return Math.round(value * 10) / 10;
}

function gearPoints(cx: number, cy: number, outer: number, inner: number, teeth: number): string {
    const points: string[] = [];
    const step = (Math.PI * 2) / (teeth * 4);
    for (let index = 0; index < teeth * 4; index++) {
        const radius = index % 4 < 2 ? outer : inner;
        const angle = index * step - Math.PI / 2;
        points.push(
            `${round(cx + radius * Math.cos(angle))},${round(cy + radius * Math.sin(angle))}`,
        );
    }
    return points.join(' ');
}

function gear(
    cx: number,
    cy: number,
    outer: number,
    fill: string,
    stroke = IRON,
    teeth = 12,
): string {
    const inner = outer * 0.82;
    return (
        `<polygon points="${gearPoints(cx, cy, outer, inner, teeth)}" fill="${fill}" stroke="${stroke}" stroke-width="2"/>` +
        `<circle cx="${cx}" cy="${cy}" r="${round(outer * 0.3)}" fill="${PARCH}" stroke="${stroke}" stroke-width="2"/>`
    );
}

function hexPoints(cx: number, cy: number, radius: number): [number, number][] {
    return [0, 1, 2, 3, 4, 5].map((index) => {
        const angle = (Math.PI / 3) * index - Math.PI / 2;
        return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    });
}

function circlePoints(cx: number, cy: number, radius: number, count = 16): [number, number][] {
    return Array.from({ length: count }, (_, index) => {
        const angle = ((Math.PI * 2) / count) * index;
        return [cx + radius * Math.cos(angle), cy + radius * Math.sin(angle)];
    });
}

function polygon(points: [number, number][], attributes: string): string {
    return `<polygon points="${points.map(([x, y]) => `${round(x)},${round(y)}`).join(' ')}" ${attributes}/>`;
}

function meeple(x: number, y: number, size: number, fill: string): string {
    const factor = size / 40;
    return (
        `<g transform="translate(${x},${y}) scale(${round(factor * 100) / 100})">` +
        `<circle cx="20" cy="8" r="7" fill="${fill}" stroke="${IRON}" stroke-width="1.5"/>` +
        `<path d="M10 17 h20 l6 14 h-5 l-2 -5 v14 h-6 v-10 h-6 v10 h-6 v-14 l-2 5 h-5 z" fill="${fill}" stroke="${IRON}" stroke-width="1.5"/>` +
        '</g>'
    );
}

/* --- Icons, drawn in a 120 × 120 box --- */

const GLYPH: Record<ActionType, string> = {
    research:
        `<path d="M50 26 h20 v26 l22 36 a7 7 0 0 1 -6 10 h-52 a7 7 0 0 1 -6 -10 l22 -36 z" fill="${PARCH}"/>` +
        `<path d="M38 76 h44 l8 13 a4 4 0 0 1 -4 5 h-52 a4 4 0 0 1 -4 -5 z" fill="${ETHER}"/>` +
        `<circle cx="56" cy="66" r="4" fill="${PARCH}"/><circle cx="66" cy="58" r="3" fill="${PARCH}"/>`,
    trade:
        `<rect x="57" y="26" width="6" height="62" fill="${PARCH}"/>` +
        `<rect x="26" y="36" width="68" height="5" rx="2" fill="${PARCH}"/>` +
        `<path d="M30 41 l-10 26 h20 z M90 41 l-10 26 h20 z" fill="none" stroke="${PARCH}" stroke-width="3"/>` +
        `<path d="M18 67 a12 8 0 0 0 24 0 z M78 67 a12 8 0 0 0 24 0 z" fill="${PARCH}"/>` +
        `<rect x="42" y="86" width="36" height="8" rx="3" fill="${PARCH}"/>`,
    build:
        `<g transform="rotate(-35 60 60)"><rect x="56" y="38" width="9" height="58" rx="3" fill="${PARCH}"/>` +
        `<rect x="34" y="26" width="52" height="18" rx="4" fill="${PARCH}"/></g>`,
    produce:
        `<rect x="32" y="52" width="56" height="42" rx="4" fill="${PARCH}"/>` +
        `<rect x="70" y="28" width="12" height="26" fill="${PARCH}"/>` +
        `<circle cx="80" cy="20" r="6" fill="${PARCH}" opacity="0.7"/><circle cx="90" cy="14" r="5" fill="${PARCH}" opacity="0.5"/>` +
        `<path d="M46 94 v-16 a14 14 0 0 1 28 0 v16 z" fill="#e0782c"/>`,
    recruit:
        `<circle cx="52" cy="38" r="12" fill="${PARCH}"/>` +
        `<path d="M32 94 v-26 a20 18 0 0 1 40 0 v26 z" fill="${PARCH}"/>` +
        `<rect x="78" y="54" width="22" height="7" rx="2" fill="${PARCH}"/><rect x="85.5" y="46.5" width="7" height="22" rx="2" fill="${PARCH}"/>`,
    expedition:
        `<ellipse cx="60" cy="48" rx="38" ry="18" fill="${PARCH}"/>` +
        `<path d="M94 48 l12 -12 v24 z" fill="${PARCH}"/>` +
        `<rect x="44" y="72" width="30" height="12" rx="3" fill="${PARCH}"/>` +
        `<path d="M48 66 l2 6 M70 66 l-2 6" stroke="${PARCH}" stroke-width="3"/>`,
};

function typeIcon(type: ActionType): string {
    return `<circle cx="60" cy="60" r="56" fill="${TYPE_COLOR[type]}" stroke="${BRASS}" stroke-width="5"/>${GLYPH[type]}`;
}

const RESOURCE_ICON: Record<string, string> = {
    coin:
        `<circle cx="60" cy="60" r="44" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="6"/>` +
        gear(60, 60, 22, BRASS, BRASS, 8),
    food:
        `<ellipse cx="60" cy="66" rx="44" ry="28" fill="#c98e4a" stroke="#8a5a26" stroke-width="4"/>` +
        `<path d="M38 52 q6 12 0 26 M56 46 q6 16 0 36 M74 46 q6 16 0 36" stroke="#8a5a26" stroke-width="4" fill="none"/>`,
    coal: polygon(
        [
            [30, 70],
            [42, 36],
            [72, 28],
            [94, 50],
            [88, 86],
            [52, 94],
        ],
        `fill="#2b2b2b" stroke="#111" stroke-width="3"`,
    ),
    brass: `<path d="M22 84 l16 -40 h44 l16 40 z" fill="#d1a03f" stroke="${BRASS}" stroke-width="4"/><path d="M42 50 h36" stroke="#f2d48a" stroke-width="4"/>`,
    science:
        `<circle cx="60" cy="64" r="40" fill="${ETHER}" opacity="0.25"/>` +
        `<path d="M60 18 q30 40 26 58 a26 26 0 0 1 -52 0 q-4 -18 26 -58 z" fill="${ETHER}" stroke="#2b5f8c" stroke-width="4"/>` +
        `<path d="M48 70 a12 12 0 0 0 12 12" stroke="${PARCH}" stroke-width="4" fill="none"/>`,
    unrest:
        `<path d="M24 44 l36 -18 l36 18 v40 l-36 18 l-36 -18 z" fill="${DANGER}" stroke="#5e1612" stroke-width="4"/>` +
        `<path d="M24 44 l36 18 l36 -18 M60 62 v40" stroke="#5e1612" stroke-width="4" fill="none"/>`,
    prestige:
        `<path d="M44 70 l-10 40 l16 -8 l10 14 l6 -44 z M76 70 l10 40 l-16 -8 l-10 14 l-6 -44 z" fill="${DANGER}"/>` +
        `<circle cx="60" cy="50" r="36" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="5"/>` +
        polygon(
            Array.from({ length: 10 }, (_, index) => {
                const radius = index % 2 === 0 ? 24 : 10;
                const angle = (Math.PI / 5) * index - Math.PI / 2;
                return [60 + radius * Math.cos(angle), 50 + radius * Math.sin(angle)] as [
                    number,
                    number,
                ];
            }),
            `fill="${BRASS}"`,
        ),
};

function iconAt(body: string, x: number, y: number, size: number): string {
    return `<g transform="translate(${x},${y}) scale(${round((size / 120) * 1000) / 1000})">${body}</g>`;
}

/* --- Material --- */

const DIE =
    `<rect x="14" y="14" width="92" height="92" rx="16" fill="#f4ecd8" stroke="${BRASS}" stroke-width="6"/>` +
    [
        [38, 38],
        [60, 60],
        [82, 82],
    ]
        .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9" fill="${IRON}"/>`)
        .join('');

function dieFace(value: number, x: number, y: number, size: number): string {
    const spots: Record<number, [number, number][]> = {
        1: [[60, 60]],
        2: [
            [38, 38],
            [82, 82],
        ],
        3: [
            [38, 38],
            [60, 60],
            [82, 82],
        ],
        4: [
            [38, 38],
            [82, 38],
            [38, 82],
            [82, 82],
        ],
    };
    const body =
        `<rect x="14" y="14" width="92" height="92" rx="16" fill="#f4ecd8" stroke="${BRASS}" stroke-width="6"/>` +
        (spots[value] ?? [])
            .map(([cx, cy]) => `<circle cx="${cx}" cy="${cy}" r="9" fill="${IRON}"/>`)
            .join('');
    return iconAt(body, x, y, size);
}

const WHISTLE =
    `<path d="M20 52 h52 a22 22 0 1 1 -8 34 h-44 z" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="4"/>` +
    `<rect x="22" y="40" width="14" height="12" fill="${BRASS}"/>` +
    `<circle cx="80" cy="70" r="8" fill="${IRON}"/>` +
    `<path d="M96 40 q10 -8 4 -20" stroke="${BRASS}" stroke-width="4" fill="none"/>`;

const SCREEN =
    `<path d="M10 100 l10 -76 l32 10 v76 z" fill="${COPPER}" stroke="${IRON}" stroke-width="3"/>` +
    `<path d="M52 34 l36 -10 v76 l-36 10 z" fill="#b8693a" stroke="${IRON}" stroke-width="3"/>` +
    `<path d="M88 24 l22 10 v76 l-22 -10 z" fill="${COPPER}" stroke="${IRON}" stroke-width="3"/>` +
    gear(70, 62, 14, BRASS_LIGHT, BRASS, 8);

const MACHINE_PART = gear(60, 60, 46, BRASS_LIGHT, BRASS, 10);

const TECH_TILE =
    polygon(
        hexPoints(60, 60, 54),
        `fill="${PARCH_DARK}" stroke="${TYPE_COLOR.research}" stroke-width="6"`,
    ) + gear(60, 60, 26, TYPE_COLOR.research, IRON, 8);

const TYPE_MARKER =
    `<circle cx="60" cy="60" r="50" fill="${IRON}" stroke="${BRASS}" stroke-width="6"/>` +
    `<circle cx="60" cy="60" r="34" fill="${PARCH}"/>` +
    `<path d="M60 60 v-26 M60 60 l18 10" stroke="${IRON}" stroke-width="6" stroke-linecap="round"/>`;

/* --- Technologies: glyphs drawn in a 120 × 120 box, with the color of their level --- */

type TechLevel = 'minor' | 'major' | 'revolutionary';

interface Tech {
    id: string;
    level: TechLevel;
    name: Text;
    glyph: (color: string) => string;
}

const TECH_STYLE: Record<TechLevel, { fill: string; stroke: string; glyph: string; cost: number }> =
    {
        minor: {
            fill: PARCH_DARK,
            stroke: TYPE_COLOR.research,
            glyph: TYPE_COLOR.research,
            cost: 3,
        },
        major: { fill: BRASS_LIGHT, stroke: BRASS, glyph: IRON, cost: 6 },
        revolutionary: { fill: ETHER, stroke: BRASS, glyph: PARCH, cost: 10 },
    };

const TECHS: Tech[] = [
    {
        id: 'tech-overtime',
        level: 'minor',
        name: { fr: 'Heures supplémentaires', en: 'Overtime' },
        glyph: (color) =>
            `<circle cx="54" cy="66" r="34" fill="none" stroke="${color}" stroke-width="8"/>` +
            `<path d="M54 66 v-20 M54 66 h15" stroke="${color}" stroke-width="7" stroke-linecap="round"/>` +
            `<path d="M98 14 v28 M84 28 h28" stroke="${color}" stroke-width="8" stroke-linecap="round"/>`,
    },
    {
        id: 'tech-dice-engineer',
        level: 'minor',
        name: { fr: 'Ingénieur du hasard', en: 'Chance Engineer' },
        glyph: (color) =>
            `<rect x="16" y="36" width="64" height="64" rx="12" fill="none" stroke="${color}" stroke-width="7"/>` +
            `<circle cx="36" cy="56" r="7" fill="${color}"/><circle cx="60" cy="80" r="7" fill="${color}"/>` +
            gear(88, 34, 22, color, color, 8),
    },
    {
        id: 'tech-canteen',
        level: 'minor',
        name: { fr: 'Cantine populaire', en: 'People’s Canteen' },
        glyph: (color) =>
            `<path d="M16 62 h88 a44 40 0 0 1 -88 0 z" fill="${color}"/>` +
            `<path d="M42 50 q-9 -12 0 -26 M60 50 q-9 -12 0 -26 M78 50 q-9 -12 0 -26" stroke="${color}" stroke-width="5" fill="none" stroke-linecap="round"/>`,
    },
    {
        id: 'tech-gas-lamps',
        level: 'minor',
        name: { fr: 'Lanternes à gaz', en: 'Gas Lamps' },
        glyph: (color) =>
            `<path d="M34 34 l26 -18 l26 18 z" fill="${color}"/>` +
            `<path d="M40 36 h40 l-6 36 h-28 z" fill="#f2c45a" stroke="${color}" stroke-width="6"/>` +
            `<rect x="55" y="72" width="10" height="36" fill="${color}"/>` +
            `<rect x="40" y="104" width="40" height="8" rx="3" fill="${color}"/>`,
    },
    {
        id: 'tech-steam-engine',
        level: 'major',
        name: { fr: 'Machine à vapeur', en: 'Steam Engine' },
        glyph: (color) =>
            `<circle cx="80" cy="72" r="28" fill="none" stroke="${color}" stroke-width="8"/>` +
            `<circle cx="80" cy="72" r="7" fill="${color}"/>` +
            `<rect x="10" y="60" width="40" height="26" rx="3" fill="${color}"/>` +
            `<path d="M50 73 L80 50" stroke="${color}" stroke-width="7" stroke-linecap="round"/>` +
            `<circle cx="26" cy="40" r="8" fill="${color}" opacity="0.5"/><circle cx="38" cy="22" r="6" fill="${color}" opacity="0.35"/>`,
    },
    {
        id: 'tech-telegraph',
        level: 'major',
        name: { fr: 'Télégraphe', en: 'Telegraph' },
        glyph: (color) =>
            `<path d="M48 18 v92 M24 32 h48 M28 48 h40" stroke="${color}" stroke-width="7" stroke-linecap="round"/>` +
            `<path d="M96 22 l-18 34 h16 l-14 36" stroke="${color}" stroke-width="7" fill="none" stroke-linejoin="round" stroke-linecap="round"/>`,
    },
    {
        id: 'tech-difference-engine',
        level: 'major',
        name: { fr: 'Machine à différences', en: 'Difference Engine' },
        glyph: (color) =>
            `<rect x="14" y="16" width="92" height="90" rx="8" fill="none" stroke="${color}" stroke-width="6"/>` +
            [36, 60, 84]
                .flatMap((x) => [40, 82].map((y) => gear(x, y, 13, color, color, 8)))
                .join(''),
    },
    {
        id: 'tech-ether-core',
        level: 'revolutionary',
        name: { fr: 'Cœur d’Éther', en: 'Ether Core' },
        glyph: (color) =>
            `<circle cx="60" cy="60" r="42" fill="${color}" opacity="0.25"/>` +
            `<circle cx="60" cy="60" r="26" fill="none" stroke="${color}" stroke-width="7"/>` +
            `<circle cx="60" cy="60" r="11" fill="${color}"/>` +
            `<path d="M60 6 v14 M60 100 v14 M6 60 h14 M100 60 h14" stroke="${color}" stroke-width="6" stroke-linecap="round"/>`,
    },
    {
        id: 'tech-clockwork-workers',
        level: 'revolutionary',
        name: { fr: 'Ouvriers mécaniques', en: 'Clockwork Workers' },
        glyph: (color) =>
            meeple(10, 22, 76, color) +
            `<circle cx="96" cy="44" r="11" fill="none" stroke="${color}" stroke-width="6"/>` +
            `<path d="M96 55 v42 M96 80 h11 M96 92 h9" stroke="${color}" stroke-width="6" stroke-linecap="round"/>`,
    },
    {
        id: 'tech-orator',
        level: 'revolutionary',
        name: { fr: 'Grand Orateur', en: 'Great Orator' },
        glyph: (color) =>
            `<circle cx="46" cy="34" r="13" fill="${color}"/>` +
            `<path d="M26 108 v-40 a20 18 0 0 1 40 0 v40 z" fill="${color}"/>` +
            `<path d="M80 40 q12 14 0 28 M94 28 q22 26 0 52" stroke="${color}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
    },
    {
        id: 'tech-oracle',
        level: 'revolutionary',
        name: { fr: 'Oracle mécanique', en: 'Mechanical Oracle' },
        glyph: (color) =>
            `<path d="M10 60 q50 -48 100 0 q-50 48 -100 0 z" fill="none" stroke="${color}" stroke-width="7"/>` +
            `<circle cx="60" cy="60" r="18" fill="${color}"/>` +
            `<circle cx="60" cy="60" r="7" fill="${ETHER}"/>`,
    },
];

const techsOf = (level: TechLevel): Tech[] => TECHS.filter((tech) => tech.level === level);

/** The cost of a level, in science: a round badge in the color of the Ether. */
function techCost(level: TechLevel, cx: number, cy: number, size: number): string {
    return (
        `<circle cx="${cx}" cy="${cy}" r="${size / 2}" fill="${IRON}" stroke="${ETHER}" stroke-width="${round(size / 10)}"/>` +
        text(
            cx,
            round(cy + size * 0.17),
            String(TECH_STYLE[level].cost),
            round(size * 0.48),
            PARCH,
            'text-anchor="middle" font-weight="bold"',
        )
    );
}

const TECH_TILE_W = 300;
const TECH_TILE_H = 330;

/** A technology tile: hexagon, cost, glyph and name. Without a tech: the back of a revolutionary tile. */
function techTile(tech: Tech | null, lang: Lang): string {
    const style = TECH_STYLE[tech?.level ?? 'revolutionary'];
    const parts: string[] = [];
    parts.push(
        polygon(hexPoints(150, 165, 160), `fill="${IRON}"`) +
            polygon(
                hexPoints(150, 165, 148),
                `fill="${style.fill}" stroke="${style.stroke}" stroke-width="8"`,
            ),
    );
    if (tech == null) {
        parts.push(`<g opacity="0.3">${gear(150, 165, 90, PARCH, PARCH, 14)}</g>`);
        parts.push(plate(150, 200, '?', 110, PARCH));
        parts.push(plate(150, 268, 'REVOLUTIO', 22, PARCH));
        return parts.join('\n');
    }
    parts.push(techCost(tech.level, 150, 62, 50));
    parts.push(iconAt(tech.glyph(style.glyph), 95, 92, 110));
    wrap(tech.name[lang], 15).forEach((line, index, lines) => {
        const y = 236 + index * 28 - (lines.length - 1) * 6;
        parts.push(text(150, y, line, 24, style.glyph, 'text-anchor="middle" font-weight="bold"'));
    });
    return parts.join('\n');
}

const AIRSHIP =
    `<ellipse cx="58" cy="48" rx="42" ry="20" fill="${STEAM}" stroke="${IRON}" stroke-width="3"/>` +
    `<path d="M96 48 l16 -14 v28 z" fill="${STEAM}" stroke="${IRON}" stroke-width="3"/>` +
    `<rect x="40" y="76" width="34" height="14" rx="3" fill="${COPPER}" stroke="${IRON}" stroke-width="3"/>` +
    `<path d="M46 66 l2 10 M68 66 l-2 10" stroke="${IRON}" stroke-width="3"/>`;

/* --- Zones --- */

interface ZoneSpec {
    id: string;
    label: Text;
    /** The step that explains the zone: a click on the zone opens it. */
    step?: string;
    rect?: [number, number, number, number];
    polygon?: [number, number][];
    when?: unknown;
}

function relative(value: number, size: number): number {
    return Math.round((value / size) * 10000) / 10000;
}

function zoneJson(zone: ZoneSpec, width: number, height: number): Record<string, unknown> {
    const result: Record<string, unknown> = { id: zone.id, label: zone.label };
    if (zone.step != null) {
        result.step = zone.step;
    }
    if (zone.rect != null) {
        const [x, y, zoneWidth, zoneHeight] = zone.rect;
        result.rect = {
            x: relative(x, width),
            y: relative(y, height),
            width: relative(zoneWidth, width),
            height: relative(zoneHeight, height),
        };
    } else if (zone.polygon != null) {
        result.polygon = zone.polygon.map(([x, y]) => [relative(x, width), relative(y, height)]);
    }
    if (zone.when != null) {
        result.when = zone.when;
    }
    return result;
}

const AIRSHIPS = { module: 'airships' };

/* --- City board: 1200 × 900 --- */

const CITY_W = 1200;
const CITY_H = 900;

const CLOCK = { cx: 200, cy: 215, r: 150 };
const ORDER_SLOT = (index: number): number => 410 + index * 125;
const MARKET_SLOT = (index: number): number => 530 + index * 125;
const TECH_R = 48;
const MINOR_TECHS = [85, 190, 295, 400].map((cx) => ({ cx, cy: 770 }));
const MAJOR_TECHS = [138, 243, 348].map((cx) => ({ cx, cy: 672 }));
const REVOLUTIONARY_TECHS = [190, 295].map((cx) => ({ cx, cy: 574 }));
const MACHINE = { cx: 680, cy: 650, r: 165 };
const UNREST_SPACE = (space: number): number => 802 - space * 26;

function cityBoard(): string {
    const parts: string[] = [];
    parts.push(`<rect width="${CITY_W}" height="${CITY_H}" rx="18" fill="${IRON}"/>`);
    parts.push(
        `<rect x="14" y="14" width="${CITY_W - 28}" height="${CITY_H - 28}" rx="12" fill="${PARCH}"/>`,
    );
    /* Decorative gears in the corners. */
    parts.push(`<g opacity="0.18">${gear(60, 470, 40, BRASS)}</g>`);

    /* Title */
    parts.push(
        `<rect x="420" y="24" width="360" height="52" rx="8" fill="${IRON}" stroke="${BRASS}" stroke-width="3"/>`,
    );
    parts.push(plate(600, 59, 'CIVITAS MACHINARUM', 24, BRASS_LIGHT));

    /* Horologium: the die and the number of actions of the week. */
    parts.push(
        `<circle cx="${CLOCK.cx}" cy="${CLOCK.cy}" r="${CLOCK.r}" fill="${PARCH_DARK}" stroke="${BRASS}" stroke-width="10"/>`,
    );
    parts.push(
        `<circle cx="${CLOCK.cx}" cy="${CLOCK.cy}" r="${CLOCK.r - 40}" fill="none" stroke="${BRASS}" stroke-width="2"/>`,
    );
    ['I', 'II', 'III', 'IV', 'V', 'VI'].forEach((numeral, index) => {
        const angle = (Math.PI / 3) * index - Math.PI / 2;
        const x = CLOCK.cx + (CLOCK.r - 20) * Math.cos(angle);
        const y = CLOCK.cy + (CLOCK.r - 20) * Math.sin(angle) + 9;
        parts.push(plate(round(x), round(y), numeral, 24));
    });
    parts.push(
        `<path d="M${CLOCK.cx} ${CLOCK.cy} L${CLOCK.cx + 70} ${CLOCK.cy - 40}" stroke="${IRON}" stroke-width="8" stroke-linecap="round"/>`,
    );
    parts.push(
        `<rect x="165" y="180" width="70" height="70" rx="10" fill="${PARCH}" stroke="${IRON}" stroke-width="3" stroke-dasharray="8 5"/>`,
    );
    parts.push(plate(CLOCK.cx, 388, 'HOROLOGIUM', 20));

    /* Tie order: the order of the types, printed under the clock. */
    parts.push(
        `<rect x="45" y="398" width="310" height="50" rx="8" fill="${PARCH_DARK}" stroke="${BRASS}" stroke-width="2"/>`,
    );
    TYPES.forEach((type, index) => {
        const body = typeIcon(type);
        parts.push(
            `<g ${type === 'expedition' ? 'opacity="0.45"' : ''}>${iconAt(body, 55 + index * 50, 403, 40)}</g>`,
        );
    });

    /* Ordo: the ranking of the types, from strongest to weakest. */
    parts.push(plate(472, 100, 'ORDO', 20));
    ['I', 'II', 'III', 'IV', 'V', 'VI'].forEach((numeral, index) => {
        const x = ORDER_SLOT(index);
        const dash = index === 5 ? 'stroke-dasharray="10 6"' : '';
        parts.push(
            `<rect x="${x}" y="120" width="115" height="105" rx="10" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3" ${dash}/>`,
        );
        parts.push(plate(x + 57, 185, numeral, 34, '#00000033'));
    });

    /* Mercatus: the deck and the cards for sale. */
    parts.push(plate(472, 280, 'MERCATUS', 20));
    parts.push(
        `<rect x="410" y="292" width="100" height="138" rx="10" fill="${COPPER}" stroke="${IRON}" stroke-width="3"/>`,
    );
    parts.push(gear(460, 361, 30, BRASS_LIGHT, BRASS, 10));
    for (let index = 0; index < 5; index++) {
        const x = MARKET_SLOT(index);
        const dash = index === 4 ? 'stroke-dasharray="10 6"' : '';
        parts.push(
            `<rect x="${x}" y="292" width="110" height="138" rx="10" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3" ${dash}/>`,
        );
        parts.push(iconAt(RESOURCE_ICON.coin ?? '', x + 35, 340, 40));
    }

    /*
     * Arbor scientiae: four minor techs, three major techs, and two
     * revolutionary techs, face down. Each tech is linked to the two below it.
     */
    parts.push(plate(243, 478, 'ARBOR SCIENTIAE', 18));
    const rows = [MINOR_TECHS, MAJOR_TECHS, REVOLUTIONARY_TECHS];
    for (let row = 1; row < rows.length; row++) {
        (rows[row] ?? []).forEach((hex, index) => {
            for (const below of (rows[row - 1] ?? []).slice(index, index + 2)) {
                parts.push(
                    `<line x1="${below.cx}" y1="${below.cy}" x2="${hex.cx}" y2="${hex.cy}" stroke="${TYPE_COLOR.research}" stroke-width="8"/>`,
                );
            }
        });
    }
    /* Each minor and major space holds the stack of one technology, shown by its glyph. */
    const levels: [TechLevel, { cx: number; cy: number }[]][] = [
        ['minor', MINOR_TECHS],
        ['major', MAJOR_TECHS],
        ['revolutionary', REVOLUTIONARY_TECHS],
    ];
    for (const [level, spaces] of levels) {
        const style = TECH_STYLE[level];
        const techs = techsOf(level);
        spaces.forEach((hex, index) => {
            parts.push(
                polygon(
                    hexPoints(hex.cx, hex.cy, TECH_R),
                    `fill="${style.fill}" stroke="${style.stroke}" stroke-width="5"`,
                ),
            );
            const tech = techs[index];
            if (level === 'revolutionary' || tech == null) {
                parts.push(plate(hex.cx, hex.cy + 14, '?', 40, PARCH));
            } else {
                parts.push(iconAt(tech.glyph(style.glyph), hex.cx - 27, hex.cy - 27, 54));
            }
        });
        /* The cost of the level, right of its row. */
        const last = spaces[spaces.length - 1];
        if (last != null) {
            parts.push(techCost(level, last.cx + 72, last.cy, 42));
        }
    }

    /* Machina magna: the central construction. */
    parts.push(plate(MACHINE.cx, 478, 'MACHINA MAGNA', 18));
    parts.push(
        `<polygon points="${gearPoints(MACHINE.cx, MACHINE.cy, MACHINE.r, MACHINE.r * 0.86, 16)}" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="5"/>`,
    );
    parts.push(
        `<circle cx="${MACHINE.cx}" cy="${MACHINE.cy}" r="${MACHINE.r * 0.78}" fill="${PARCH_DARK}" stroke="${BRASS}" stroke-width="3"/>`,
    );
    for (let index = 0; index < 14; index++) {
        const angle = ((Math.PI * 2) / 14) * index - Math.PI / 2;
        const x = MACHINE.cx + 98 * Math.cos(angle);
        const y = MACHINE.cy + 98 * Math.sin(angle);
        parts.push(
            `<circle cx="${round(x)}" cy="${round(y)}" r="17" fill="${PARCH}" stroke="${IRON}" stroke-width="3"/>`,
        );
    }
    parts.push(gear(MACHINE.cx, MACHINE.cy, 40, COPPER, IRON, 10));

    /* Tumultus: the unrest track; the last space starts the riot. */
    parts.push(plate(920, 478, 'TUMULTUS', 18));
    for (let space = 1; space <= 12; space++) {
        const fill = space === 12 ? DANGER : space >= 9 ? '#d79a8f' : PARCH_DARK;
        parts.push(
            `<rect x="885" y="${UNREST_SPACE(space)}" width="70" height="24" rx="4" fill="${fill}" stroke="${IRON}" stroke-width="2"/>`,
        );
        parts.push(
            text(920, UNREST_SPACE(space) + 18, String(space), 15, space === 12 ? PARCH : INK),
        );
    }

    /* Officium: the workers for hire. */
    parts.push(
        `<rect x="990" y="488" width="180" height="150" rx="10" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3"/>`,
    );
    parts.push(plate(1080, 515, 'OFFICIUM', 18));
    for (let index = 0; index < 6; index++) {
        const x = 1008 + (index % 3) * 52;
        const y = 530 + Math.floor(index / 3) * 52;
        parts.push(
            `<circle cx="${x + 20}" cy="${y + 22}" r="22" fill="${PARCH}" stroke="${STEAM}" stroke-width="2"/>`,
        );
        parts.push(`<g opacity="0.35">${meeple(x + 2, y + 2, 36, STEAM)}</g>`);
    }

    /* Portus aerius: the docks of the Airships expansion. */
    parts.push(
        `<rect x="990" y="660" width="180" height="155" rx="10" fill="${PARCH}" stroke="${TYPE_COLOR.expedition}" stroke-width="3" stroke-dasharray="10 6"/>`,
    );
    parts.push(plate(1080, 688, 'PORTUS AERIUS', 15, TYPE_COLOR.expedition));
    parts.push(`<g opacity="0.5">${iconAt(AIRSHIP, 1035, 700, 90)}</g>`);

    /* Prestige track, 0 to 30. */
    for (let index = 0; index <= 30; index++) {
        const x = 30 + index * 36.6;
        const fill = index % 5 === 0 ? BRASS_LIGHT : PARCH_DARK;
        parts.push(
            `<rect x="${round(x)}" y="838" width="34" height="42" rx="4" fill="${fill}" stroke="${IRON}" stroke-width="2"/>`,
        );
        parts.push(text(round(x + 17), 866, String(index), 15));
    }
    return parts.join('\n');
}

const CITY_ZONES: ZoneSpec[] = [
    {
        id: 'clock',
        label: { fr: 'Horologium (l’Horloge)', en: 'Horologium (the Clock)' },
        step: 'city-clock',
        polygon: circlePoints(CLOCK.cx, CLOCK.cy, CLOCK.r + 6),
    },
    {
        id: 'die-space',
        label: { fr: 'Emplacement du dé', en: 'Die space' },
        step: 'city-clock',
        rect: [160, 175, 80, 80],
    },
    {
        id: 'tie-order',
        label: { fr: 'Ordre de départage', en: 'Tie order' },
        step: 'city-clock',
        rect: [40, 393, 320, 60],
    },
    {
        id: 'order-track',
        label: { fr: 'Ordo (piste de l’ordre)', en: 'Ordo (order track)' },
        step: 'city-ordo',
        rect: [400, 85, 640, 150],
    },
    {
        id: 'order-slot-6',
        label: { fr: 'Ordo, case VI', en: 'Ordo, space VI' },
        step: 'city-ordo',
        rect: [1043, 112, 130, 122],
        when: AIRSHIPS,
    },
    {
        id: 'market-deck',
        label: { fr: 'Pioche du marché', en: 'Market deck' },
        step: 'city-market',
        rect: [402, 284, 116, 154],
    },
    {
        id: 'market',
        label: { fr: 'Mercatus (le marché)', en: 'Mercatus (the market)' },
        step: 'city-market',
        rect: [522, 284, 500, 154],
    },
    {
        id: 'market-extra',
        label: { fr: 'Cinquième case du marché', en: 'Fifth market space' },
        step: 'city-market',
        rect: [1022, 284, 126, 154],
        when: { any: [{ players: [5] }, AIRSHIPS] },
    },
    {
        id: 'minor-techs',
        label: { fr: 'Technologies mineures', en: 'Minor technologies' },
        step: 'ref-minor-techs',
        rect: [35, 718, 415, 104],
    },
    {
        id: 'major-techs',
        label: { fr: 'Technologies majeures', en: 'Major technologies' },
        step: 'ref-major-techs',
        rect: [88, 620, 310, 104],
    },
    {
        id: 'revolutionary-techs',
        label: { fr: 'Technologies révolutionnaires', en: 'Revolutionary technologies' },
        step: 'ref-revolutionary-techs',
        /* Around the two hexagons. */
        polygon: [
            [190, 522],
            [295, 522],
            [340, 548],
            [340, 600],
            [295, 626],
            [190, 626],
            [145, 600],
            [145, 548],
        ],
    },
    {
        id: 'great-machine',
        label: { fr: 'Machina magna (la Grande Machine)', en: 'Machina magna (the Great Machine)' },
        step: 'city-machine',
        polygon: circlePoints(MACHINE.cx, MACHINE.cy, MACHINE.r + 4),
    },
    {
        id: 'unrest-track',
        label: { fr: 'Tumultus (piste de tension)', en: 'Tumultus (unrest track)' },
        step: 'city-unrest',
        rect: [878, UNREST_SPACE(11) - 3, 84, UNREST_SPACE(1) + 27 - (UNREST_SPACE(11) - 3)],
    },
    {
        id: 'riot-space',
        label: { fr: 'Case de l’Émeute', en: 'Riot space' },
        step: 'city-unrest',
        rect: [878, UNREST_SPACE(12) - 3, 84, 30],
    },
    {
        id: 'hiring-hall',
        label: { fr: 'Officium (bureau d’embauche)', en: 'Officium (hiring hall)' },
        step: 'city-hall',
        rect: [984, 482, 192, 162],
    },
    {
        id: 'docks',
        label: { fr: 'Portus aerius (les docks)', en: 'Portus aerius (the docks)' },
        step: 'city-hall',
        rect: [984, 654, 192, 167],
        when: AIRSHIPS,
    },
    {
        id: 'prestige-track',
        label: { fr: 'Piste de prestige', en: 'Prestige track' },
        step: 'goal',
        rect: [24, 832, 1152, 54],
    },
];

/* --- Guild board: 1000 × 520 --- */

const GUILD_W = 1000;
const GUILD_H = 520;
const PROGRAM_SLOT = (index: number): number => 30 + index * 118;
const WAREHOUSE_ROWS = ['coin', 'food', 'coal', 'brass', 'science'];

function guildBoard(color: string, name: string): string {
    const parts: string[] = [];
    parts.push(`<rect width="${GUILD_W}" height="${GUILD_H}" rx="16" fill="${COPPER}"/>`);
    parts.push(
        `<rect x="12" y="12" width="${GUILD_W - 24}" height="${GUILD_H - 24}" rx="10" fill="${PARCH}"/>`,
    );
    parts.push(`<rect x="12" y="12" width="${GUILD_W - 24}" height="46" rx="10" fill="${color}"/>`);
    parts.push(plate(500, 44, `COLLEGIUM ${name}`, 22, PARCH));

    /* The program: one slot per action type, then the slot of the spy card. */
    const programTypes: ActionType[] = ['research', 'trade', 'build', 'produce', 'recruit'];
    programTypes.forEach((type, index) => {
        const x = PROGRAM_SLOT(index);
        parts.push(
            `<rect x="${x}" y="78" width="108" height="212" rx="10" fill="${PARCH_DARK}" stroke="${TYPE_COLOR[type]}" stroke-width="4"/>`,
        );
        parts.push(iconAt(typeIcon(type), x + 29, 88, 50));
        parts.push(
            `<rect x="${x + 12}" y="150" width="84" height="126" rx="6" fill="none" stroke="${STEAM}" stroke-width="2" stroke-dasharray="6 4"/>`,
        );
    });
    const spyX = PROGRAM_SLOT(5);
    parts.push(
        `<rect x="${spyX}" y="78" width="108" height="212" rx="10" fill="${PARCH}" stroke="${IRON}" stroke-width="3" stroke-dasharray="10 6"/>`,
    );
    parts.push(plate(spyX + 54, 120, 'EXPLO-', 14));
    parts.push(plate(spyX + 54, 138, 'RATOR', 14));
    parts.push(
        `<rect x="${spyX + 12}" y="150" width="84" height="126" rx="6" fill="none" stroke="${STEAM}" stroke-width="2" stroke-dasharray="6 4"/>`,
    );

    /* Dormitorium: where workers rest. */
    parts.push(
        `<rect x="760" y="78" width="215" height="222" rx="10" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3"/>`,
    );
    parts.push(plate(867, 104, 'DORMITORIUM', 16));
    for (let index = 0; index < 8; index++) {
        const x = 776 + (index % 4) * 48;
        const y = 120 + Math.floor(index / 4) * 86;
        parts.push(
            `<rect x="${x}" y="${y}" width="42" height="74" rx="6" fill="${PARCH}" stroke="${STEAM}" stroke-width="2"/>`,
        );
        parts.push(
            `<rect x="${x + 6}" y="${y + 6}" width="30" height="12" rx="4" fill="${PARCH_DARK}"/>`,
        );
    }

    /* Horreum: the resources, one track each. */
    parts.push(
        `<rect x="25" y="318" width="540" height="182" rx="10" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3"/>`,
    );
    parts.push(plate(295, 342, 'HORREUM', 16));
    WAREHOUSE_ROWS.forEach((resource, row) => {
        const y = 352 + row * 29;
        parts.push(iconAt(RESOURCE_ICON[resource] ?? '', 40, y, 26));
        for (let index = 0; index <= 10; index++) {
            parts.push(
                `<rect x="${78 + index * 43}" y="${y + 1}" width="39" height="24" rx="3" fill="${PARCH}" stroke="${STEAM}" stroke-width="1.5"/>`,
            );
            parts.push(text(97 + index * 43, y + 19, String(index), 13, STEAM));
        }
    });

    /* Officinae: three workshops. */
    parts.push(
        `<rect x="580" y="318" width="210" height="182" rx="10" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3"/>`,
    );
    parts.push(plate(685, 342, 'OFFICINAE', 16));
    for (let index = 0; index < 3; index++) {
        const x = 594 + index * 66;
        parts.push(
            `<rect x="${x}" y="358" width="58" height="128" rx="6" fill="${PARCH}" stroke="${TYPE_COLOR.build}" stroke-width="3" stroke-dasharray="6 4"/>`,
        );
        parts.push(iconAt(GLYPH.build.replaceAll(PARCH, TYPE_COLOR.build), x + 9, 402, 40));
    }

    /* Diplomata: the technologies of the guild. */
    parts.push(
        `<rect x="805" y="318" width="170" height="182" rx="10" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3"/>`,
    );
    parts.push(plate(890, 342, 'DIPLOMATA', 16));
    [
        [850, 395],
        [930, 395],
        [850, 455],
        [930, 455],
    ].forEach(([cx, cy]) => {
        parts.push(
            polygon(
                hexPoints(cx ?? 0, cy ?? 0, 30),
                `fill="${PARCH}" stroke="${TYPE_COLOR.research}" stroke-width="3"`,
            ),
        );
    });
    return parts.join('\n');
}

const GUILD_ZONES: ZoneSpec[] = [
    {
        id: 'program-slots',
        label: { fr: 'Emplacements de programmation', en: 'Program slots' },
        step: 'guild-program',
        rect: [22, 70, 594, 228],
    },
    {
        id: 'spy-slot',
        label: { fr: 'Emplacement Explorator', en: 'Explorator slot' },
        step: 'guild-program',
        rect: [PROGRAM_SLOT(5) - 6, 70, 120, 228],
    },
    {
        id: 'dormitory',
        label: { fr: 'Dormitorium (le dortoir)', en: 'Dormitorium (the dormitory)' },
        step: 'guild-dormitory',
        rect: [754, 72, 227, 234],
    },
    {
        id: 'warehouse',
        label: { fr: 'Horreum (l’entrepôt)', en: 'Horreum (the warehouse)' },
        step: 'guild-warehouse',
        rect: [19, 312, 552, 194],
    },
    {
        id: 'workshops',
        label: { fr: 'Officinae (les ateliers)', en: 'Officinae (the workshops)' },
        step: 'guild-workshops',
        rect: [574, 312, 222, 194],
    },
    {
        id: 'patents',
        label: { fr: 'Diplomata (les technologies)', en: 'Diplomata (the technologies)' },
        step: 'guild-workshops',
        rect: [799, 312, 182, 194],
    },
];

/* --- Table at setup: 1200 × 800 --- */

const TABLE_W = 1200;
const TABLE_H = 800;
const CITY_SCALE = 0.45;
const CITY_AT = { x: 330, y: 195 };
const GUILD_SCALE = 0.3;
const SEAT = {
    bottom: { x: 450, y: 625 },
    topRight: { x: 630, y: 20 },
    topLeft: { x: 270, y: 20 },
    left: { x: 40, y: 250 },
    right: { x: 1004, y: 250 },
};
const GW = GUILD_W * GUILD_SCALE;
const GH = GUILD_H * GUILD_SCALE;

function table(): string {
    const parts: string[] = [];
    parts.push(`<rect width="${TABLE_W}" height="${TABLE_H}" fill="#6b4a2f"/>`);
    for (let y = 0; y < TABLE_H; y += 50) {
        parts.push(
            `<line x1="0" y1="${y}" x2="${TABLE_W}" y2="${y + 8}" stroke="#5e4028" stroke-width="3"/>`,
        );
    }
    parts.push(
        `<g transform="translate(${CITY_AT.x},${CITY_AT.y}) scale(${CITY_SCALE})">${cityBoard()}</g>`,
    );
    parts.push(
        `<g transform="translate(${SEAT.bottom.x},${SEAT.bottom.y}) scale(${GUILD_SCALE})">${guildBoard(GUILDS[0]?.color ?? '', 'FERRUM')}</g>`,
    );
    parts.push(
        `<g transform="translate(${SEAT.topRight.x},${SEAT.topRight.y}) scale(${GUILD_SCALE})">${guildBoard(GUILDS[1]?.color ?? '', 'CUPRUM')}</g>`,
    );
    parts.push(
        `<g transform="translate(${SEAT.left.x + GH},${SEAT.left.y}) rotate(90) scale(${GUILD_SCALE})">${guildBoard(GUILDS[2]?.color ?? '', 'ARGENTUM')}</g>`,
    );
    parts.push(
        `<g transform="translate(${SEAT.right.x},${SEAT.right.y + GW}) rotate(-90) scale(${GUILD_SCALE})">${guildBoard(GUILDS[3]?.color ?? '', 'AURUM')}</g>`,
    );
    parts.push(
        `<g transform="translate(${SEAT.topLeft.x},${SEAT.topLeft.y}) scale(${GUILD_SCALE})">${guildBoard(GUILDS[4]?.color ?? '', 'PLUMBUM')}</g>`,
    );

    /* Screens in front of the bottom guild. */
    parts.push(iconAt(SCREEN, 770, 660, 90));

    /* General supply. */
    parts.push(
        `<rect x="30" y="600" width="270" height="180" rx="14" fill="#00000033" stroke="${BRASS_LIGHT}" stroke-width="3" stroke-dasharray="10 6"/>`,
    );
    parts.push(
        iconAt(RESOURCE_ICON.unrest ?? '', 45, 615, 56) +
            iconAt(RESOURCE_ICON.unrest ?? '', 75, 630, 56),
    );
    parts.push(iconAt(TYPE_MARKER, 150, 615, 56) + iconAt(DIE, 215, 615, 56));
    parts.push(
        meeple(50, 700, 40, BRASS_LIGHT) +
            meeple(82, 700, 40, BRASS_LIGHT) +
            meeple(114, 700, 40, BRASS_LIGHT),
    );
    parts.push(
        iconAt(MACHINE_PART, 160, 690, 60) +
            iconAt(MACHINE_PART, 200, 715, 50) +
            iconAt(TECH_TILE, 235, 690, 56),
    );

    /* The game box, for the material that is not used. */
    parts.push(
        `<rect x="900" y="610" width="270" height="170" rx="10" fill="${IRON}" stroke="${BRASS}" stroke-width="4"/>`,
    );
    parts.push(gear(970, 695, 50, BRASS, BRASS_LIGHT, 12));
    parts.push(plate(1090, 690, 'DEMO EX', 20, BRASS_LIGHT));
    parts.push(plate(1090, 718, 'MACHINA', 20, BRASS_LIGHT));
    return parts.join('\n');
}

const TABLE_ZONES: ZoneSpec[] = [
    {
        id: 'city-board',
        label: { fr: 'Plateau commun', en: 'City board' },
        rect: [CITY_AT.x, CITY_AT.y, CITY_W * CITY_SCALE, CITY_H * CITY_SCALE],
    },
    {
        id: 'seat-1',
        label: { fr: 'Place 1', en: 'Seat 1' },
        rect: [SEAT.bottom.x, SEAT.bottom.y, GW, GH],
    },
    {
        id: 'seat-2',
        label: { fr: 'Place 2', en: 'Seat 2' },
        rect: [SEAT.topRight.x, SEAT.topRight.y, GW, GH],
    },
    {
        id: 'seat-3',
        label: { fr: 'Place 3', en: 'Seat 3' },
        rect: [SEAT.left.x, SEAT.left.y, GH, GW],
        when: { players: [3, 4, 5] },
    },
    {
        id: 'seat-4',
        label: { fr: 'Place 4', en: 'Seat 4' },
        rect: [SEAT.right.x, SEAT.right.y, GH, GW],
        when: { players: [4, 5] },
    },
    {
        id: 'seat-5',
        label: { fr: 'Place 5', en: 'Seat 5' },
        rect: [SEAT.topLeft.x, SEAT.topLeft.y, GW, GH],
        when: { players: [5] },
    },
    {
        id: 'automaton-seat',
        label: { fr: 'Place de l’automate', en: 'Automaton seat' },
        step: 'setup-automaton',
        rect: [SEAT.left.x, SEAT.left.y, GH, GW],
        when: { all: [{ module: 'automaton' }, { players: [2] }] },
    },
    {
        id: 'screen',
        label: { fr: 'Paravent', en: 'Screen' },
        rect: [765, 655, 100, 100],
    },
    {
        id: 'supply',
        label: { fr: 'Réserve générale', en: 'General supply' },
        step: 'setup-supply',
        rect: [26, 596, 278, 188],
    },
    {
        id: 'game-box',
        label: { fr: 'Boîte du jeu', en: 'Game box' },
        rect: [896, 606, 278, 178],
    },
];

/* --- Action cards: 500 × 700, one image per language --- */

interface Card {
    id: string;
    type: ActionType;
    /** For spy cards: the type whose effect the card applies. */
    effectType?: ActionType;
    modifier: number;
    cost?: number;
    kind: 'BASIS' | 'MERCATUS' | 'EXPLORATOR';
    name: Text;
    effect: Text;
}

const CARDS: Card[] = [
    {
        id: 'card-research-base',
        type: 'research',
        modifier: 0,
        kind: 'BASIS',
        name: { fr: 'Laboratoire', en: 'Laboratory' },
        effect: {
            fr: 'Gagnez 1 science par ouvrier. Puis achetez des technologies avec votre science.',
            en: 'Gain 1 science per worker. Then buy technologies with your science.',
        },
    },
    {
        id: 'card-trade-base',
        type: 'trade',
        modifier: 0,
        kind: 'BASIS',
        name: { fr: 'Comptoir', en: 'Trading Post' },
        effect: {
            fr: 'Achetez 1 carte du marché, 2 si vous avez 3 ouvriers ou plus. Vendez des ressources : 1 pièce chacune.',
            en: 'Buy 1 market card, 2 if you have 3 workers or more. Sell resources: 1 coin each.',
        },
    },
    {
        id: 'card-build-base',
        type: 'build',
        modifier: 0,
        kind: 'BASIS',
        name: { fr: 'Atelier de montage', en: 'Assembly Shop' },
        effect: {
            fr: 'Une construction par ouvrier. Chacune coûte 1 charbon et 1 laiton.',
            en: 'One construction per worker. Each costs 1 coal and 1 brass.',
        },
    },
    {
        id: 'card-produce-base',
        type: 'produce',
        modifier: 0,
        kind: 'BASIS',
        name: { fr: 'Fonderie', en: 'Foundry' },
        effect: {
            fr: 'Gagnez 1 ressource par ouvrier : nourriture, charbon ou laiton.',
            en: 'Gain 1 resource per worker: food, coal or brass.',
        },
    },
    {
        id: 'card-recruit-base',
        type: 'recruit',
        modifier: 0,
        kind: 'BASIS',
        name: { fr: 'Bureau d’embauche', en: 'Hiring Office' },
        effect: {
            fr: 'Recrutez 1 ouvrier de l’Officium par ouvrier. Payez 2 pièces par recrue.',
            en: 'Hire 1 worker from the Officium per worker. Pay 2 coins per recruit.',
        },
    },
    {
        id: 'card-expedition-base',
        type: 'expedition',
        modifier: 0,
        kind: 'BASIS',
        name: { fr: 'Hangar', en: 'Hangar' },
        effect: {
            fr: 'Envoyez 1 dirigeable au Portus aerius pour 2 ouvriers.',
            en: 'Send 1 airship to the Portus aerius for every 2 workers.',
        },
    },
    {
        id: 'card-blast-furnace',
        type: 'produce',
        modifier: 1,
        cost: 4,
        kind: 'MERCATUS',
        name: { fr: 'Haut-fourneau', en: 'Blast Furnace' },
        effect: {
            fr: 'Gagnez 1 ressource par ouvrier : nourriture, charbon ou laiton. Gagnez aussi 1 charbon.',
            en: 'Gain 1 resource per worker: food, coal or brass. Also gain 1 coal.',
        },
    },
    {
        id: 'card-guild-exchange',
        type: 'trade',
        modifier: 1,
        cost: 4,
        kind: 'MERCATUS',
        name: { fr: 'Bourse des guildes', en: 'Guild Exchange' },
        effect: {
            fr: 'Achetez 1 carte du marché par 2 ouvriers (au moins 1). Vendez des ressources : 2 pièces chacune.',
            en: 'Buy 1 market card per 2 workers (at least 1). Sell resources: 2 coins each.',
        },
    },
    {
        id: 'card-cog-academy',
        type: 'research',
        modifier: 2,
        cost: 5,
        kind: 'MERCATUS',
        name: { fr: 'Académie des rouages', en: 'Cog Academy' },
        effect: {
            fr: 'Gagnez 1 science par ouvrier, plus 2. Puis achetez des technologies.',
            en: 'Gain 1 science per worker, plus 2. Then buy technologies.',
        },
    },
    {
        id: 'card-steam-crane',
        type: 'build',
        modifier: 1,
        cost: 5,
        kind: 'MERCATUS',
        name: { fr: 'Grue à vapeur', en: 'Steam Crane' },
        effect: {
            fr: 'Une construction par ouvrier. Chacune coûte 1 charbon ou 1 laiton, au choix.',
            en: 'One construction per worker. Each costs 1 coal or 1 brass, your choice.',
        },
    },
    {
        id: 'card-press-gang',
        type: 'recruit',
        modifier: 1,
        cost: 3,
        kind: 'MERCATUS',
        name: { fr: 'Racoleurs', en: 'Press Gang' },
        effect: {
            fr: 'Recrutez 1 ouvrier par ouvrier. Payez 1 pièce par recrue. Ajoutez 1 cube de tension.',
            en: 'Hire 1 worker per worker. Pay 1 coin per recruit. Add 1 unrest cube.',
        },
    },
    {
        id: 'card-smuggler',
        type: 'trade',
        effectType: 'produce',
        modifier: -1,
        cost: 3,
        kind: 'EXPLORATOR',
        name: { fr: 'Contrebandier', en: 'Smuggler' },
        effect: {
            fr: 'Déclenchée par le Commerce. Effet de Production : 1 ressource par ouvrier.',
            en: 'Triggered by Trade. Production effect: 1 resource per worker.',
        },
    },
    {
        id: 'card-industrial-spy',
        type: 'build',
        effectType: 'research',
        modifier: 0,
        cost: 4,
        kind: 'EXPLORATOR',
        name: { fr: 'Espion industriel', en: 'Industrial Spy' },
        effect: {
            fr: 'Déclenchée par la Construction. Effet de Recherche : 1 science par ouvrier.',
            en: 'Triggered by Construction. Research effect: 1 science per worker.',
        },
    },
    {
        id: 'card-mad-inventor',
        type: 'expedition',
        effectType: 'research',
        modifier: 1,
        cost: 5,
        kind: 'EXPLORATOR',
        name: { fr: 'L’Inventeur fou', en: 'The Mad Inventor' },
        effect: {
            fr: 'Déclenchée par l’Expédition. Effet de Recherche : 2 science par ouvrier.',
            en: 'Triggered by Expedition. Research effect: 2 science per worker.',
        },
    },
];

/** French typography: a no-break space before ? ! : ; » and after «. */
function frenchSpaces(content: string): string {
    return content.replace(/ ([?!:;»])/g, '\u00a0$1').replace(/« /g, '«\u00a0');
}

/** Apply French typography to every French text of a value: `{ "fr": "…" }`. */
function frenchTexts(value: unknown): unknown {
    if (Array.isArray(value)) {
        return value.map(frenchTexts);
    }
    if (value != null && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([key, item]) => [
                key,
                key === 'fr' && typeof item === 'string' ? frenchSpaces(item) : frenchTexts(item),
            ]),
        );
    }
    return value;
}

function wrap(content: string, width: number): string[] {
    const lines: string[] = [];
    let line = '';
    /* Keep a number with the word that follows it: "1 coin". */
    for (const word of frenchSpaces(content).replace(/(\d) /g, '$1\u00a0').split(' ')) {
        if (line !== '' && (line + ' ' + word).length > width) {
            lines.push(line);
            line = word;
        } else {
            line = line === '' ? word : `${line} ${word}`;
        }
    }
    if (line !== '') {
        lines.push(line);
    }
    return lines;
}

function formatModifier(value: number): string {
    if (value > 0) {
        return `+${value}`;
    }
    return value < 0 ? `−${-value}` : '0';
}

function card(data: Card, lang: Lang): string {
    const color = TYPE_COLOR[data.type];
    const parts: string[] = [];
    parts.push(`<rect width="500" height="700" rx="24" fill="${IRON}"/>`);
    parts.push(
        `<rect x="12" y="12" width="476" height="676" rx="18" fill="${PARCH}" stroke="${color}" stroke-width="6"/>`,
    );
    /* Type, top left. */
    parts.push(iconAt(typeIcon(data.type), 25, 25, 124));
    /* Modifier, top right. */
    parts.push(
        `<polygon points="${gearPoints(415, 87, 64, 54, 12)}" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="3"/>`,
    );
    parts.push(
        text(
            415,
            103,
            formatModifier(data.modifier),
            46,
            INK,
            'text-anchor="middle" font-weight="bold"',
        ),
    );
    /* Name. */
    const name = data.name[lang];
    const nameSize = Math.min(34, Math.floor(820 / Math.max(name.length, 1)));
    parts.push(`<rect x="30" y="168" width="440" height="66" rx="10" fill="${color}"/>`);
    parts.push(text(250, 212, name, nameSize, PARCH, 'text-anchor="middle" font-weight="bold"'));
    /* Illustration. */
    parts.push(`<rect x="30" y="246" width="440" height="186" rx="10" fill="${PARCH_DARK}"/>`);
    parts.push(`<g opacity="0.25">${gear(120, 340, 70, BRASS)}${gear(390, 300, 50, BRASS)}</g>`);
    if (data.effectType != null) {
        parts.push(iconAt(typeIcon(data.type), 110, 284, 110));
        parts.push(
            `<path d="M232 339 h40 l-12 -12 m12 12 l-12 12" stroke="${INK}" stroke-width="6" fill="none" stroke-linecap="round"/>`,
        );
        parts.push(iconAt(typeIcon(data.effectType), 282, 284, 110));
    } else {
        parts.push(iconAt(typeIcon(data.type), 180, 274, 140));
    }
    /* Effect. */
    parts.push(
        `<rect x="30" y="444" width="440" height="176" rx="10" fill="${PARCH}" stroke="${color}" stroke-width="3"/>`,
    );
    wrap(data.effect[lang], 32).forEach((line, index) => {
        parts.push(text(250, 484 + index * 30, line, 23));
    });
    /* Cost, bottom left. */
    if (data.cost != null) {
        parts.push(
            `<circle cx="80" cy="655" r="28" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="4"/>`,
        );
        parts.push(
            text(80, 666, String(data.cost), 30, INK, 'text-anchor="middle" font-weight="bold"'),
        );
    }
    /* Kind, bottom right. */
    parts.push(plate(390, 664, data.kind, 20, color));
    return parts.join('\n');
}

const CARD_ZONES: ZoneSpec[] = [
    {
        id: 'card-type',
        label: { fr: 'Type d’action', en: 'Action type' },
        step: 'card-anatomy-type',
        rect: [20, 20, 134, 134],
    },
    {
        id: 'card-modifier',
        label: { fr: 'Modificateur', en: 'Modifier' },
        step: 'card-anatomy-modifier',
        rect: [348, 20, 134, 134],
    },
    {
        id: 'card-name',
        label: { fr: 'Nom', en: 'Name' },
        step: 'card-anatomy-effect',
        rect: [26, 164, 448, 74],
    },
    {
        id: 'card-effect',
        label: { fr: 'Effet', en: 'Effect' },
        step: 'card-anatomy-effect',
        rect: [26, 440, 448, 184],
    },
    {
        id: 'card-cost',
        label: { fr: 'Coût', en: 'Cost' },
        step: 'card-anatomy-cost',
        rect: [46, 622, 68, 68],
    },
    {
        id: 'card-kind',
        label: { fr: 'Famille', en: 'Family' },
        step: 'card-anatomy-cost',
        rect: [300, 636, 180, 42],
    },
];

/* --- Examples --- */

const EXAMPLE_TYPES: ActionType[] = ['research', 'trade', 'build', 'produce', 'recruit'];
const EXAMPLE_GUILDS = [
    { guild: GUILDS[0], workers: [0, 3, 0, 1, 0], modifiers: [0, 0, 0, 0, 0] },
    { guild: GUILDS[1], workers: [0, 1, 2, 1, 0], modifiers: [0, 0, 1, 0, 0] },
    { guild: GUILDS[2], workers: [2, 0, 0, 2, 0], modifiers: [0, 0, 0, 0, 0] },
];

function exampleReveal(): string {
    const parts: string[] = [];
    parts.push(`<rect width="1000" height="620" rx="16" fill="${PARCH}"/>`);
    parts.push(dieFace(2, 40, 20, 90));
    EXAMPLE_TYPES.forEach((type, column) => {
        parts.push(iconAt(typeIcon(type), 268 + column * 140, 26, 76));
    });
    EXAMPLE_GUILDS.forEach(({ guild, workers, modifiers }, row) => {
        const y = 125 + row * 120;
        parts.push(
            `<rect x="20" y="${y}" width="200" height="104" rx="10" fill="${guild?.color}"/>`,
        );
        parts.push(plate(120, y + 60, guild?.name ?? '', 22, PARCH));
        workers.forEach((count, column) => {
            const x = 250 + column * 140;
            const empty = count === 0;
            parts.push(
                `<rect x="${x}" y="${y}" width="112" height="104" rx="8" fill="${empty ? PARCH_DARK : PARCH}" stroke="${TYPE_COLOR[EXAMPLE_TYPES[column] ?? 'research']}" stroke-width="${empty ? 2 : 4}" ${empty ? 'opacity="0.6"' : ''}/>`,
            );
            for (let index = 0; index < count; index++) {
                parts.push(meeple(x + 8 + index * 32, y + 34, 40, BRASS_LIGHT));
            }
            const modifier = modifiers[column] ?? 0;
            if (modifier !== 0) {
                parts.push(
                    `<polygon points="${gearPoints(x + 96, y + 16, 22, 18, 10)}" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="2"/>`,
                );
                parts.push(
                    text(
                        x + 96,
                        y + 23,
                        formatModifier(modifier),
                        18,
                        INK,
                        'text-anchor="middle" font-weight="bold"',
                    ),
                );
            }
        });
    });
    /* Strength of each type. */
    parts.push(`<rect x="20" y="490" width="960" height="110" rx="12" fill="${IRON}"/>`);
    parts.push(plate(120, 560, 'Σ', 44, BRASS_LIGHT));
    EXAMPLE_TYPES.forEach((_, column) => {
        const total = EXAMPLE_GUILDS.reduce(
            (sum, { workers, modifiers }) =>
                sum +
                (workers[column] ?? 0) +
                ((workers[column] ?? 0) > 0 ? (modifiers[column] ?? 0) : 0),
            0,
        );
        const x = 306 + column * 140;
        parts.push(
            `<circle cx="${x}" cy="545" r="38" fill="${BRASS_LIGHT}" stroke="${BRASS}" stroke-width="4"/>`,
        );
        parts.push(text(x, 562, String(total), 44, INK, 'text-anchor="middle" font-weight="bold"'));
    });
    return parts.join('\n');
}

function exampleOrder(): string {
    const ranking: [ActionType, number][] = [
        ['trade', 4],
        ['produce', 4],
        ['build', 3],
        ['research', 2],
        ['recruit', 0],
    ];
    const parts: string[] = [];
    parts.push(`<rect width="1000" height="340" rx="16" fill="${PARCH}"/>`);
    ranking.forEach(([type, total], index) => {
        const x = 40 + index * 190;
        parts.push(plate(x + 80, 50, ['I', 'II', 'III', 'IV', 'V'][index] ?? '', 28));
        parts.push(
            `<rect x="${x}" y="66" width="160" height="150" rx="12" fill="${PARCH_DARK}" stroke="${IRON}" stroke-width="3"/>`,
        );
        parts.push(iconAt(typeIcon(type), x + 30, 76, 100));
        parts.push(
            text(x + 80, 205, String(total), 26, INK, 'text-anchor="middle" font-weight="bold"'),
        );
    });
    /* The die gives 2: the first two types are triggered. */
    parts.push(`<path d="M40 240 v20 h350 v-20" stroke="${BRASS}" stroke-width="8" fill="none"/>`);
    parts.push(dieFace(2, 175, 262, 66));
    /* Overtime triggers a third type, for 1 unrest cube. */
    parts.push(
        `<path d="M420 240 v20 h160 v-20" stroke="${DANGER}" stroke-width="6" stroke-dasharray="12 8" fill="none"/>`,
    );
    parts.push(iconAt(RESOURCE_ICON.unrest ?? '', 470, 266, 60));
    return parts.join('\n');
}

/* --- Cover: 800 × 500 --- */

function cover(): string {
    const parts: string[] = [];
    parts.push(`<rect width="800" height="500" fill="${IRON}"/>`);
    parts.push(
        `<g opacity="0.35">${gear(140, 120, 150, BRASS, BRASS, 16)}${gear(720, 440, 110, COPPER, COPPER, 14)}${gear(700, 90, 60, BRASS, BRASS, 10)}</g>`,
    );
    parts.push(iconAt(AIRSHIP, 520, 40, 200));
    parts.push(
        `<rect x="90" y="190" width="620" height="140" rx="14" fill="${PARCH}" stroke="${BRASS}" stroke-width="6"/>`,
    );
    parts.push(plate(400, 268, 'DEMO EX MACHINA', 54, INK));
    parts.push(plate(400, 310, 'QVOD ERAT DEMONSTRANDVM', 20, COPPER));
    TYPES.slice(0, 5).forEach((type, index) => {
        parts.push(iconAt(typeIcon(type), 195 + index * 85, 370, 70));
    });
    return parts.join('\n');
}

/* --- Output --- */

interface AssetSpec {
    id: string;
    path: string;
    width: number;
    height: number;
    alt?: Text;
    localized?: Record<Lang, string>;
}

const assets: AssetSpec[] = [];

function writeAsset(path: string, content: string): void {
    const file = resolve(ROOT, path);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, content);
}

function addImage(
    id: string,
    path: string,
    width: number,
    height: number,
    body: string,
    alt?: Text,
): void {
    writeAsset(path, svg(width, height, body));
    assets.push({ id, path, width, height, ...(alt != null && { alt }) });
}

addImage('cover', 'assets/cover.svg', 800, 500, cover(), {
    fr: 'Demo ex Machina : un dirigeable au-dessus des engrenages de la cité',
    en: 'Demo ex Machina: an airship above the gears of the city',
});
addImage('city-board', 'assets/boards/city-board.svg', CITY_W, CITY_H, cityBoard(), {
    fr: 'Le plateau commun : Horloge, Ordo, marché, arbre technologique, Grande Machine, tension',
    en: 'The city board: Clock, Ordo, market, technology tree, Great Machine, unrest',
});
addImage(
    'guild-board',
    'assets/boards/guild-board.svg',
    GUILD_W,
    GUILD_H,
    guildBoard(GUILDS[0]?.color ?? '', 'FERRUM'),
    {
        fr: 'Le plateau de la guilde Ferrum',
        en: 'The board of the Ferrum guild',
    },
);
addImage('table', 'assets/boards/table.svg', TABLE_W, TABLE_H, table(), {
    fr: 'La table pour cinq guildes, avec la réserve et la boîte',
    en: 'The table for five guilds, with the supply and the box',
});
addImage('example-reveal', 'assets/examples/example-reveal.svg', 1000, 620, exampleReveal(), {
    fr: 'Les programmes révélés de trois guildes et la force de chaque type',
    en: 'The revealed programs of three guilds and the strength of each type',
});
addImage('example-order', 'assets/examples/example-order.svg', 1000, 340, exampleOrder(), {
    fr: 'L’Ordo de l’exemple : Commerce et Production déclenchés, Construction en heures supplémentaires',
    en: 'The Ordo of the example: Trade and Production triggered, Construction on overtime',
});

for (const type of TYPES) {
    addImage(`icon-${type}`, `assets/icons/${type}.svg`, 120, 120, typeIcon(type));
}
for (const resource of Object.keys(RESOURCE_ICON)) {
    addImage(
        `icon-${resource}`,
        `assets/icons/${resource}.svg`,
        120,
        120,
        RESOURCE_ICON[resource] ?? '',
    );
}
const TOKENS: [string, string][] = [
    ['die', DIE],
    ['worker', meeple(20, 14, 80, BRASS_LIGHT)],
    ['whistle', WHISTLE],
    ['screen', SCREEN],
    ['machine-part', MACHINE_PART],
    ['tech-tile', TECH_TILE],
    ['type-marker', TYPE_MARKER],
    ['airship', AIRSHIP],
];
for (const [id, body] of TOKENS) {
    addImage(id, `assets/tokens/${id}.svg`, 120, 120, body);
}
addImage('tech-back', 'assets/techs/back.svg', TECH_TILE_W, TECH_TILE_H, techTile(null, 'fr'), {
    fr: 'Le dos d’une technologie révolutionnaire',
    en: 'The back of a revolutionary technology',
});
for (const tech of TECHS) {
    const name = tech.id.replace(/^tech-/, '');
    const localized = {} as Record<Lang, string>;
    for (const lang of ['fr', 'en'] as const) {
        localized[lang] = `assets/techs/${lang}/${name}.svg`;
        writeAsset(localized[lang], svg(TECH_TILE_W, TECH_TILE_H, techTile(tech, lang)));
    }
    assets.push({
        id: tech.id,
        path: localized.fr,
        width: TECH_TILE_W,
        height: TECH_TILE_H,
        alt: { fr: `Tuile ${tech.name.fr}`, en: `${tech.name.en} tile` },
        localized,
    });
}
for (const data of CARDS) {
    const name = data.id.replace(/^card-/, '');
    const localized = {} as Record<Lang, string>;
    for (const lang of ['fr', 'en'] as const) {
        localized[lang] = `assets/cards/${lang}/${name}.svg`;
        writeAsset(localized[lang], svg(500, 700, card(data, lang)));
    }
    assets.push({
        id: data.id,
        path: localized.fr,
        width: 500,
        height: 700,
        alt: { fr: `Carte ${data.name.fr}`, en: `${data.name.en} card` },
        localized,
    });
}

const scenes = [
    {
        id: 'table',
        title: { fr: 'La table', en: 'The table' },
        asset: 'table',
        zones: TABLE_ZONES.map((zone) => zoneJson(zone, TABLE_W, TABLE_H)),
    },
    {
        id: 'city',
        title: { fr: 'Le plateau commun', en: 'The city board' },
        asset: 'city-board',
        zones: CITY_ZONES.map((zone) => zoneJson(zone, CITY_W, CITY_H)),
    },
    {
        id: 'guild',
        title: { fr: 'Un plateau de guilde', en: 'A guild board' },
        asset: 'guild-board',
        zones: GUILD_ZONES.map((zone) => zoneJson(zone, GUILD_W, GUILD_H)),
    },
    {
        id: 'card',
        title: { fr: 'Une carte d’action', en: 'An action card' },
        asset: 'card-blast-furnace',
        zones: CARD_ZONES.map((zone) => zoneJson(zone, 500, 700)),
    },
];

const manifest = resolve(ROOT, 'ludex.json');
const data = JSON.parse(readFileSync(manifest, 'utf8')) as Record<string, unknown>;
data.assets = assets;
data.scenes = scenes;
/* The texts too, so that a "?" never starts a line in French. */
const typeset = frenchTexts(data);
/* Format like the rest of the repository, so that `npm run check` passes. */
const options = (await resolveConfig(manifest)) ?? {};
writeFileSync(manifest, await format(JSON.stringify(typeset), { ...options, filepath: manifest }));
console.warn(`${assets.length} images, ${scenes.length} scenes written to ${ROOT}`);
