import { z } from 'zod';

/*
 * The Ludex package format, version 1. This file is the single source of
 * truth: the TypeScript types are inferred from it and the JSON Schema
 * (schema/ludex.schema.json) is generated from it.
 *
 * The schema only checks the shape of a package. Rules that need the whole
 * package (unique ids, references, languages) are in validate.ts.
 */

export const FORMAT_VERSION = 1;

/** A lowercase identifier: `saloon`, `character-card`, `phase-2`. */
export const Id = z
    .string()
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, 'Expected a lowercase id with dashes: "my-id"');

/** A language code: `fr`, `en`, `pt-br`. */
export const Lang = z.string().regex(/^[a-z]{2}(-[a-z]{2})?$/, 'Expected a language code: "fr"');

/** A text in one or more languages: `{ "fr": "…", "en": "…" }`. */
export const LocalizedText = z.record(Lang, z.string().min(1));

/**
 * A text with Markdown (bold, italic, lists) and references:
 * `[Saloon](@zone:saloon)`, `[coins](@comp:coin)`, `[Dealer](@term:dealer)`,
 * `[see example 1](@section:example-1)`, `[see step](@step:deck)`.
 * A zone reference can name several zones: `[value](@zone:plan-value,built-value)`.
 */
export const RichText = LocalizedText;

/** A relative path inside the package, without `..`: `assets/cards/sheriff.webp`. */
export const AssetPath = z
    .string()
    .regex(/^(?!\/)(?!.*(^|\/)\.\.(\/|$))[^\\]+$/, 'Expected a relative path inside the package');

/*
 * Conditions. A condition is true or false for a given configuration
 * (number of players and active modules). An element with a false
 * condition is not shown.
 */
export type Condition =
    | { players: number[] }
    | { module: string }
    | { not: Condition }
    | { all: Condition[] }
    | { any: Condition[] };

export const Condition: z.ZodType<Condition> = z.lazy(() =>
    z.union([
        z.strictObject({ players: z.array(z.int().min(1)).min(1) }),
        z.strictObject({ module: Id }),
        z.strictObject({ not: Condition }),
        z.strictObject({ all: z.array(Condition).min(1) }),
        z.strictObject({ any: z.array(Condition).min(1) }),
    ]),
);

const Range = z
    .strictObject({ min: z.int().min(1), max: z.int().min(1) })
    .refine((range) => range.min <= range.max, 'Expected min <= max');

export const Credit = z.strictObject({
    role: LocalizedText,
    names: z.array(z.string().min(1)).min(1),
});

export const Link = z.strictObject({
    label: LocalizedText,
    url: z.url(),
});

export const Game = z.strictObject({
    title: LocalizedText,
    subtitle: LocalizedText.optional(),
    description: RichText.optional(),
    publisher: z.string().min(1).optional(),
    /** Authors of the game (not of the package), for the catalog and its filters. */
    designers: z.array(z.string().min(1)).optional(),
    year: z.int().optional(),
    players: Range,
    /** Duration of a game, in minutes. */
    duration: Range.optional(),
    minAge: z.int().min(1).optional(),
    /** Asset id of the cover image. */
    cover: Id.optional(),
    credits: z.array(Credit).optional(),
    links: z.array(Link).optional(),
});

/** A color in hexadecimal: `#1f6f8b`. */
export const Color = z.string().regex(/^#[0-9a-fA-F]{6}$/, 'Expected a color: "#1f6f8b"');

/**
 * The colors of the reader for this game, to match the look of the box.
 * The reader derives the dark theme from them. The colors of notes,
 * exceptions and tips do not change: they have a meaning.
 */
export const Theme = z.strictObject({
    /** The main color: links, buttons, the current section, the focus ring. White text goes on it. */
    accent: Color.optional(),
    /** The color of what is highlighted: zones on the scene, the words that point to them. */
    highlight: Color.optional(),
});

export const ModuleKind = z.enum(['variant', 'expansion', 'promo']);

/** A variant, an expansion or a promo item that the reader can turn on. */
export const Module = z.strictObject({
    id: Id,
    kind: ModuleKind,
    name: LocalizedText,
    description: RichText.optional(),
    /** The module is only offered when this condition is true (e.g. a player count). */
    when: Condition.optional(),
    /** Modules that must be active for this one to be active. */
    requires: z.array(Id).optional(),
    /** Modules that cannot be active at the same time as this one. */
    incompatibleWith: z.array(Id).optional(),
});

export const Asset = z.strictObject({
    id: Id,
    path: AssetPath,
    width: z.int().min(1),
    height: z.int().min(1),
    alt: LocalizedText.optional(),
    /** Per-language versions of the image, for images with printed text. */
    localized: z.record(Lang, AssetPath).optional(),
});

/** A point in relative coordinates: 0 is the left or top edge, 1 the right or bottom edge. */
const Unit = z.number().min(0).max(1);
export const Point = z.tuple([Unit, Unit]);

const ZoneBase = {
    id: Id,
    label: LocalizedText,
    /** The step that explains this place. A click on the zone opens it. */
    step: Id.optional(),
    when: Condition.optional(),
};

/** A rectangle: top-left corner, then size. */
export const Rect = z.strictObject({ x: Unit, y: Unit, width: Unit, height: Unit });

/**
 * A named place of a scene, as a rectangle or a polygon. Zone ids are unique
 * in their scene. Two scenes can show the same place with the same id: the
 * table at setup and the table during a round, for instance. A reference
 * `@zone:<id>` points to the zone of the scene shown with the text.
 */
export const Zone = z.union([
    z.strictObject({ ...ZoneBase, rect: Rect }),
    z.strictObject({ ...ZoneBase, polygon: z.array(Point).min(3) }),
]);

/** An illustration of the table, a board or a player board, with named zones. */
export const Scene = z.strictObject({
    id: Id,
    title: LocalizedText.optional(),
    asset: Id,
    zones: z.array(Zone),
});

/** A quantity, given once or per player count. */
export const Quantity = z.union([
    z.int().min(0),
    z.array(z.strictObject({ players: z.array(z.int().min(1)).min(1), count: z.int().min(0) })),
]);

/** An element of the game material: "character card", "Sheriff", "coin". */
export const Component = z.strictObject({
    id: Id,
    name: LocalizedText,
    /** The more general component this one is a kind of: "Sheriff" → "character card". */
    parent: Id.optional(),
    asset: Id.optional(),
    quantity: Quantity.optional(),
    description: RichText.optional(),
    when: Condition.optional(),
});

/** A word of the game: "Dealer", "inactive player". */
export const Term = z.strictObject({
    id: Id,
    name: LocalizedText,
    definition: RichText,
    /** An icon or image that stands for the term, such as the icon of an effect type. */
    asset: Id.optional(),
    when: Condition.optional(),
});

/** A reference to show on the scene or in the side panel: `zone:saloon`, `comp:coin`. */
export const FocusRef = z.string().regex(/^(zone|comp):[a-z0-9]+(-[a-z0-9]+)*$/, {
    message: 'Expected "zone:<id>" or "comp:<id>"',
});

export const BlockKind = z.enum(['text', 'note', 'exception', 'tip']);

/** A part of a step that has its own condition, or its own look (note, exception). */
export const Block = z.strictObject({
    kind: BlockKind.optional(),
    text: RichText,
    when: Condition.optional(),
    /**
     * The difference that the condition makes is minor: a number or a
     * quantity changes, but no rule is added or removed. The reader shows
     * player counts whose rules differ only by minor changes and by the
     * setup as close. Applies to the content of the element too.
     */
    minor: z.boolean().optional(),
});

/** One screen of explanation. */
export const Step = z.strictObject({
    id: Id,
    title: LocalizedText.optional(),
    text: RichText,
    blocks: z.array(Block).optional(),
    /** The scene to show. Default: the scene of the section, or of its closest parent with one. */
    scene: Id.optional(),
    /** An image to show instead of a scene (an example from the rules, for instance). */
    image: Id.optional(),
    /** Zones and components to show without a link in the text. */
    focus: z.array(FocusRef).optional(),
    when: Condition.optional(),
    /** See `minor` on a block. */
    minor: z.boolean().optional(),
});

export const SectionType = z.enum([
    'overview',
    'components',
    'setup',
    'gameplay',
    'end',
    'scoring',
    'examples',
    'reference',
    'faq',
    'resources',
    'custom',
]);

/**
 * How the children of a section follow each other:
 * - `sequence`: one after the other;
 * - `choice`: the player picks one of them;
 * - `branch`: one of them applies, decided by the game, not by the player
 *   (the action of the card being resolved, the way the game ended), described
 *   in `decidedBy`;
 * - `loop`: repeated until a condition, described in `repeat`;
 * - `simultaneous`: all players at the same time.
 */
export const Flow = z.enum(['sequence', 'choice', 'branch', 'loop', 'simultaneous']);

export type Section = {
    id: string;
    type?: z.infer<typeof SectionType>;
    title: z.infer<typeof LocalizedText>;
    intro?: z.infer<typeof RichText>;
    scene?: string;
    flow?: z.infer<typeof Flow>;
    repeat?: z.infer<typeof LocalizedText>;
    decidedBy?: z.infer<typeof LocalizedText>;
    steps?: z.infer<typeof Step>[];
    children?: Section[];
    when?: Condition;
    minor?: boolean;
};

/**
 * A section of the rules. Sections nest: the gameplay section holds rounds,
 * which hold phases, which hold actions. Section and step ids are unique in
 * the whole package, so the text can link to them. A section without a
 * scene shows the scene of its parent.
 */
export const Section: z.ZodType<Section> = z.lazy(() =>
    z.strictObject({
        id: Id,
        /** Only top-level sections need a type. */
        type: SectionType.optional(),
        title: LocalizedText,
        intro: RichText.optional(),
        scene: Id.optional(),
        flow: Flow.optional(),
        /** How many times, or until when: "3 rounds (4 with 2 players)". */
        repeat: LocalizedText.optional(),
        /** For a `branch` flow, what decides the child that applies: "the action being resolved". */
        decidedBy: LocalizedText.optional(),
        steps: z.array(Step).optional(),
        children: z.array(Section).optional(),
        when: Condition.optional(),
        /** See `minor` on a block. */
        minor: z.boolean().optional(),
    }),
);

export const Package = z.strictObject({
    $schema: z.string().optional(),
    format: z.literal(FORMAT_VERSION),
    id: Id,
    /** Version of the package content, free form: "1.0", "2024-11". */
    version: z.string().min(1).optional(),
    languages: z.array(Lang).min(1),
    game: Game,
    theme: Theme.optional(),
    modules: z.array(Module).optional(),
    assets: z.array(Asset),
    scenes: z.array(Scene).optional(),
    components: z.array(Component).optional(),
    glossary: z.array(Term).optional(),
    sections: z.array(Section).min(1),
});

/** One entry of a source's `index.json`: enough to show the game in the catalog. */
export const IndexEntry = z.strictObject({
    id: Id,
    /** Folder of the package, relative to the index. */
    path: AssetPath,
    title: LocalizedText,
    languages: z.array(Lang).min(1),
    players: Range,
    duration: Range.optional(),
    /** Cover image, relative to the index. */
    cover: AssetPath.optional(),
    publisher: z.string().min(1).optional(),
    designers: z.array(z.string().min(1)).optional(),
    year: z.int().optional(),
    /** Version of the package content. */
    version: z.string().min(1).optional(),
});

/** The `index.json` of a source: the list of its packages. */
export const SourceIndex = z.strictObject({
    $schema: z.string().optional(),
    format: z.literal(FORMAT_VERSION),
    packages: z.array(IndexEntry),
});

export type Lang = z.infer<typeof Lang>;
export type LocalizedText = z.infer<typeof LocalizedText>;
export type RichText = z.infer<typeof RichText>;
export type Game = z.infer<typeof Game>;
export type Color = z.infer<typeof Color>;
export type Theme = z.infer<typeof Theme>;
export type Module = z.infer<typeof Module>;
export type Asset = z.infer<typeof Asset>;
export type Point = z.infer<typeof Point>;
export type Rect = z.infer<typeof Rect>;
export type Zone = z.infer<typeof Zone>;
export type Scene = z.infer<typeof Scene>;
export type Quantity = z.infer<typeof Quantity>;
export type Component = z.infer<typeof Component>;
export type Term = z.infer<typeof Term>;
export type FocusRef = z.infer<typeof FocusRef>;
export type Block = z.infer<typeof Block>;
export type Step = z.infer<typeof Step>;
export type SectionType = z.infer<typeof SectionType>;
export type Flow = z.infer<typeof Flow>;
export type Package = z.infer<typeof Package>;
export type IndexEntry = z.infer<typeof IndexEntry>;
export type SourceIndex = z.infer<typeof SourceIndex>;
