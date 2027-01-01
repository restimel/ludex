import type { z } from 'zod';
import { conditionTerms } from './conditions.ts';
import { findRefs, isRefKind, type RefKind } from './refs.ts';
import {
    Package,
    type Condition,
    type LocalizedText,
    type Package as PackageData,
    type Quantity,
    type Section,
    type Step,
} from './schema.ts';
import { contrast, MIN_TEXT_CONTRAST } from './theme.ts';

/*
 * Package validation. The schema checks the shape; this file checks the rules
 * that need the whole package: unique ids, references between elements,
 * complete translations, player counts and asset files.
 */

export type Severity = 'error' | 'warning';

export interface Issue {
    severity: Severity;
    /** Where the problem is, in JSON terms: `sections[2].steps[0].text.fr`. */
    path: string;
    message: string;
}

export interface ValidateOptions {
    /** Return whether a file exists, relative to the package folder. Skipped if not given. */
    fileExists?: (path: string) => boolean;
}

export interface ValidationResult {
    /** The parsed package, if the shape is valid. */
    package?: PackageData;
    issues: Issue[];
}

export function hasErrors(issues: readonly Issue[]): boolean {
    return issues.some((issue) => issue.severity === 'error');
}

export function formatPath(path: readonly PropertyKey[]): string {
    return path
        .map((key, index) => {
            if (typeof key === 'number') {
                return `[${key}]`;
            }
            return index === 0 ? String(key) : `.${String(key)}`;
        })
        .join('');
}

function schemaIssues(error: z.ZodError): Issue[] {
    return error.issues.map((issue) => ({
        severity: 'error',
        path: formatPath(issue.path),
        message: issue.message,
    }));
}

/** Validate a parsed `ludex.json`. */
export function validatePackage(data: unknown, options: ValidateOptions = {}): ValidationResult {
    const parsed = Package.safeParse(data);
    if (!parsed.success) {
        return { issues: schemaIssues(parsed.error) };
    }
    return { package: parsed.data, issues: new Checker(parsed.data, options).run() };
}

/*
 * The scene shown with a step: its own scene, else the scene of its section.
 * A step with an image shows the image instead, without zones.
 */
function shownScene(step: Step, sectionScene: string | null): string | null {
    return step.image != null ? null : (step.scene ?? sectionScene);
}

/* Ids by kind, with the path where each was declared. */
type Registry = Map<string, string>;

class Checker {
    private readonly issues: Issue[] = [];
    private readonly pkg: PackageData;
    private readonly options: ValidateOptions;
    private readonly languages: ReadonlySet<string>;

    private readonly modules: Registry = new Map();
    private readonly assets: Registry = new Map();
    private readonly scenes: Registry = new Map();
    /* Zone ids are unique in their scene: two scenes can show the same place. */
    private readonly zones = new Map<string, Registry>();
    private readonly components: Registry = new Map();
    private readonly terms: Registry = new Map();
    private readonly sections: Registry = new Map();
    private readonly steps: Registry = new Map();
    private readonly usedAssets = new Set<string>();

    constructor(pkg: PackageData, options: ValidateOptions) {
        this.pkg = pkg;
        this.options = options;
        this.languages = new Set(pkg.languages);
    }

    run(): Issue[] {
        this.registerAll();
        this.checkGame();
        this.checkTheme();
        this.checkModules();
        this.checkAssets();
        this.checkScenes();
        this.checkComponents();
        this.checkGlossary();
        this.pkg.sections.forEach((section, index) => {
            this.checkSection(section, `sections[${index}]`, true);
        });
        this.checkUnusedAssets();
        return this.issues;
    }

    private error(path: string, message: string): void {
        this.issues.push({ severity: 'error', path, message });
    }

    private warning(path: string, message: string): void {
        this.issues.push({ severity: 'warning', path, message });
    }

    /* Ids */

    private register(registry: Registry, kind: string, id: string, path: string): void {
        const first = registry.get(id);
        if (first != null) {
            this.error(`${path}.id`, `Duplicate ${kind} id "${id}", already used at ${first}.`);
            return;
        }
        registry.set(id, path);
    }

    private registerAll(): void {
        const { pkg } = this;
        pkg.modules?.forEach((module, index) => {
            this.register(this.modules, 'module', module.id, `modules[${index}]`);
        });
        pkg.assets.forEach((asset, index) => {
            this.register(this.assets, 'asset', asset.id, `assets[${index}]`);
        });
        pkg.scenes?.forEach((scene, sceneIndex) => {
            const scenePath = `scenes[${sceneIndex}]`;
            this.register(this.scenes, 'scene', scene.id, scenePath);
            const zones: Registry = this.zones.get(scene.id) ?? new Map();
            this.zones.set(scene.id, zones);
            scene.zones.forEach((zone, zoneIndex) => {
                this.register(zones, 'zone', zone.id, `${scenePath}.zones[${zoneIndex}]`);
            });
        });
        pkg.components?.forEach((component, index) => {
            this.register(this.components, 'component', component.id, `components[${index}]`);
        });
        pkg.glossary?.forEach((term, index) => {
            this.register(this.terms, 'term', term.id, `glossary[${index}]`);
        });
        const visit = (section: Section, path: string): void => {
            this.register(this.sections, 'section', section.id, path);
            section.steps?.forEach((step, index) => {
                this.register(this.steps, 'step', step.id, `${path}.steps[${index}]`);
            });
            section.children?.forEach((child, index) => {
                visit(child, `${path}.children[${index}]`);
            });
        };
        pkg.sections.forEach((section, index) => {
            visit(section, `sections[${index}]`);
        });
    }

    private checkRef(registry: Registry, kind: string, id: string | undefined, path: string): void {
        if (id != null && !registry.has(id)) {
            this.error(path, `Unknown ${kind} "${id}".`);
        }
    }

    private useAsset(id: string | undefined, path: string): void {
        if (id == null) {
            return;
        }
        this.checkRef(this.assets, 'asset', id, path);
        this.usedAssets.add(id);
    }

    /* Texts */

    private checkText(text: LocalizedText | undefined, path: string): void {
        if (text == null) {
            return;
        }
        for (const lang of this.languages) {
            if (text[lang] == null) {
                this.error(path, `Missing "${lang}" text.`);
            }
        }
        for (const lang of Object.keys(text)) {
            if (!this.languages.has(lang)) {
                this.error(`${path}.${lang}`, `Language "${lang}" is not in "languages".`);
            }
        }
    }

    /*
     * `scene` is the scene shown with the text, if the text belongs to a
     * section or a step: its zone references must be zones of that scene.
     * `null` means a step without a scene. `undefined` means a text shown
     * anywhere (glossary, components): any zone of the package is accepted.
     */
    private checkRichText(
        text: LocalizedText | undefined,
        path: string,
        scene?: string | null,
    ): void {
        if (text == null) {
            return;
        }
        this.checkText(text, path);
        for (const [lang, markdown] of Object.entries(text)) {
            for (const ref of findRefs(markdown)) {
                for (const id of ref.ids) {
                    this.checkTextRef(ref.kind, id, `${path}.${lang}`, scene);
                }
            }
        }
    }

    private checkZoneRef(id: string, path: string, scene: string | null | undefined): void {
        if (scene === undefined) {
            const known = Array.from(this.zones.values()).some((zones) => zones.has(id));
            if (!known) {
                this.error(path, `Unknown zone "${id}".`);
            }
            return;
        }
        if (scene === null) {
            this.error(path, `Zone "${id}" has no scene to be shown on.`);
            return;
        }
        const zones = this.zones.get(scene);
        /* An unknown scene is reported where it is declared. */
        if (zones != null && !zones.has(id)) {
            this.error(path, `Unknown zone "${id}" in scene "${scene}".`);
        }
    }

    private checkTextRef(kind: string, id: string, path: string, scene?: string | null): void {
        if (!isRefKind(kind)) {
            this.error(path, `Unknown reference kind "@${kind}:".`);
            return;
        }
        if (kind === 'zone') {
            this.checkZoneRef(id, path, scene);
            return;
        }
        const registries: Record<Exclude<RefKind, 'zone'>, [Registry, string]> = {
            comp: [this.components, 'component'],
            term: [this.terms, 'term'],
            section: [this.sections, 'section'],
            step: [this.steps, 'step'],
        };
        const [registry, label] = registries[kind];
        this.checkRef(registry, label, id, path);
    }

    /* Player counts and conditions */

    private checkPlayers(players: readonly number[], path: string): void {
        const { min, max } = this.pkg.game.players;
        for (const count of players) {
            if (count < min || count > max) {
                this.error(path, `${count} players is outside the game range (${min}–${max}).`);
            }
        }
    }

    private checkCondition(condition: Condition | undefined, path: string): void {
        if (condition == null) {
            return;
        }
        const { modules, players } = conditionTerms(condition);
        for (const id of modules) {
            this.checkRef(this.modules, 'module', id, path);
        }
        this.checkPlayers(players, path);
    }

    private checkQuantity(quantity: Quantity | undefined, path: string): void {
        if (quantity == null || typeof quantity === 'number') {
            return;
        }
        quantity.forEach((entry, index) => {
            this.checkPlayers(entry.players, `${path}[${index}].players`);
        });
    }

    /* Elements */

    private checkGame(): void {
        const { game } = this.pkg;
        this.checkText(game.title, 'game.title');
        this.checkText(game.subtitle, 'game.subtitle');
        this.checkRichText(game.description, 'game.description');
        this.useAsset(game.cover, 'game.cover');
        game.credits?.forEach((credit, index) => {
            this.checkText(credit.role, `game.credits[${index}].role`);
        });
        game.links?.forEach((link, index) => {
            this.checkText(link.label, `game.links[${index}].label`);
        });
    }

    /* The reader puts white text on the accent, and the accent as text on a white page. */
    private checkTheme(): void {
        const accent = this.pkg.theme?.accent;
        if (accent == null) {
            return;
        }
        const ratio = contrast(accent, '#ffffff');
        if (ratio < MIN_TEXT_CONTRAST) {
            this.warning(
                'theme.accent',
                `Use a darker accent: its contrast with white is ${ratio.toFixed(1)}, under ` +
                    `${MIN_TEXT_CONTRAST}, so links and the text on buttons are hard to read.`,
            );
        }
    }

    private checkModules(): void {
        this.pkg.modules?.forEach((module, index) => {
            const path = `modules[${index}]`;
            this.checkText(module.name, `${path}.name`);
            this.checkRichText(module.description, `${path}.description`);
            this.checkCondition(module.when, `${path}.when`);
            for (const key of ['requires', 'incompatibleWith'] as const) {
                module[key]?.forEach((id, refIndex) => {
                    const refPath = `${path}.${key}[${refIndex}]`;
                    if (id === module.id) {
                        this.error(refPath, `A module cannot refer to itself.`);
                    }
                    this.checkRef(this.modules, 'module', id, refPath);
                });
            }
            const both = module.requires?.filter((id) => module.incompatibleWith?.includes(id));
            if (both != null && both.length > 0) {
                this.error(path, `Modules both required and incompatible: ${both.join(', ')}.`);
            }
        });
    }

    private checkAssets(): void {
        const { fileExists } = this.options;
        this.pkg.assets.forEach((asset, index) => {
            const path = `assets[${index}]`;
            this.checkText(asset.alt, `${path}.alt`);
            const files: [string, string][] = [[`${path}.path`, asset.path]];
            for (const [lang, file] of Object.entries(asset.localized ?? {})) {
                if (!this.languages.has(lang)) {
                    this.error(
                        `${path}.localized.${lang}`,
                        `Language "${lang}" is not in "languages".`,
                    );
                }
                files.push([`${path}.localized.${lang}`, file]);
            }
            if (fileExists != null) {
                for (const [filePath, file] of files) {
                    if (!fileExists(file)) {
                        this.error(filePath, `File not found: ${file}.`);
                    }
                }
            }
        });
    }

    private checkScenes(): void {
        this.pkg.scenes?.forEach((scene, sceneIndex) => {
            const path = `scenes[${sceneIndex}]`;
            this.checkText(scene.title, `${path}.title`);
            this.useAsset(scene.asset, `${path}.asset`);
            scene.zones.forEach((zone, zoneIndex) => {
                const zonePath = `${path}.zones[${zoneIndex}]`;
                this.checkText(zone.label, `${zonePath}.label`);
                this.checkCondition(zone.when, `${zonePath}.when`);
                this.checkRef(this.steps, 'step', zone.step, `${zonePath}.step`);
                if ('rect' in zone) {
                    const { x, y, width, height } = zone.rect;
                    if (x + width > 1 || y + height > 1) {
                        this.error(`${zonePath}.rect`, 'The rectangle goes past the image.');
                    }
                }
            });
        });
    }

    private checkComponents(): void {
        const parents = new Map<string, string | undefined>();
        this.pkg.components?.forEach((component, index) => {
            const path = `components[${index}]`;
            parents.set(component.id, component.parent);
            this.checkText(component.name, `${path}.name`);
            this.checkRichText(component.description, `${path}.description`);
            this.checkRef(this.components, 'component', component.parent, `${path}.parent`);
            this.useAsset(component.asset, `${path}.asset`);
            this.checkQuantity(component.quantity, `${path}.quantity`);
            this.checkCondition(component.when, `${path}.when`);
        });
        for (const [id, path] of this.components) {
            const seen = new Set<string>();
            let current: string | undefined = id;
            while (current != null && !seen.has(current)) {
                seen.add(current);
                current = parents.get(current);
            }
            if (current === id) {
                this.error(`${path}.parent`, `Component "${id}" is its own ancestor.`);
            }
        }
    }

    private checkGlossary(): void {
        this.pkg.glossary?.forEach((term, index) => {
            const path = `glossary[${index}]`;
            this.checkText(term.name, `${path}.name`);
            this.checkRichText(term.definition, `${path}.definition`);
            this.useAsset(term.asset, `${path}.asset`);
            this.checkCondition(term.when, `${path}.when`);
        });
    }

    private checkSection(
        section: Section,
        path: string,
        topLevel: boolean,
        parentScene: string | null = null,
    ): void {
        /* A section shows its own scene, else the scene of its parent. */
        const scene = section.scene ?? parentScene;
        if (topLevel && section.type == null) {
            this.warning(`${path}.type`, 'A top-level section should have a type.');
        }
        this.checkText(section.title, `${path}.title`);
        /* The intro is shown with the first step, so with what that step shows. */
        const firstStep = section.steps?.[0];
        const introScene = firstStep == null ? scene : shownScene(firstStep, scene);
        this.checkRichText(section.intro, `${path}.intro`, introScene);
        this.checkText(section.repeat, `${path}.repeat`);
        this.checkText(section.decidedBy, `${path}.decidedBy`);
        this.checkRef(this.scenes, 'scene', section.scene, `${path}.scene`);
        this.checkCondition(section.when, `${path}.when`);
        if (section.flow != null && (section.children == null || section.children.length === 0)) {
            this.warning(`${path}.flow`, '"flow" has no effect on a section without children.');
        }
        if (section.decidedBy != null && section.flow !== 'branch') {
            this.warning(
                `${path}.decidedBy`,
                '"decidedBy" has no effect without the "branch" flow.',
            );
        }
        if ((section.steps?.length ?? 0) === 0 && (section.children?.length ?? 0) === 0) {
            this.warning(path, 'The section has no steps and no children.');
        }
        section.steps?.forEach((step, index) => {
            this.checkStep(step, `${path}.steps[${index}]`, scene);
        });
        section.children?.forEach((child, index) => {
            this.checkSection(child, `${path}.children[${index}]`, false, scene);
        });
    }

    private checkStep(step: Step, path: string, sectionScene: string | null): void {
        const scene = shownScene(step, sectionScene);
        this.checkText(step.title, `${path}.title`);
        this.checkRichText(step.text, `${path}.text`, scene);
        this.checkRef(this.scenes, 'scene', step.scene, `${path}.scene`);
        this.useAsset(step.image, `${path}.image`);
        if (step.image != null && step.scene != null) {
            this.warning(`${path}.scene`, '"scene" has no effect on a step with an "image".');
        }
        this.checkCondition(step.when, `${path}.when`);
        step.blocks?.forEach((block, index) => {
            this.checkRichText(block.text, `${path}.blocks[${index}].text`, scene);
            this.checkCondition(block.when, `${path}.blocks[${index}].when`);
        });
        step.focus?.forEach((ref, index) => {
            const [kind = '', id = ''] = ref.split(':');
            this.checkTextRef(kind, id, `${path}.focus[${index}]`, scene);
        });
    }

    private checkUnusedAssets(): void {
        for (const [id, path] of this.assets) {
            if (!this.usedAssets.has(id)) {
                this.warning(path, `Asset "${id}" is not used.`);
            }
        }
    }
}
