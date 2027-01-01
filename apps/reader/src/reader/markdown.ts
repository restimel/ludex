import MarkdownIt from 'markdown-it';
import { isRefKind, refIds } from '@ludex/format';

/*
 * Rich text to HTML. Raw HTML in the source is escaped. References
 * (`[label](@kind:id)`) become elements that carry `data-ref="kind:id"`
 * (`data-ref="zone:a,b"` for a link to several zones):
 * buttons for what the reader shows next to the text (zones, components,
 * terms), links for what it navigates to (sections, steps). The component
 * that shows the HTML handles their clicks.
 */

const markdown = new MarkdownIt({ html: false, linkify: false, typographer: false });
const escape = markdown.utils.escapeHtml;

const NAVIGATION_KINDS = new Set(['section', 'step']);

/*
 * What closes the link being rendered. Rendering is synchronous and links do
 * not nest, so one slot is enough.
 */
let linkClose: string | undefined;

markdown.renderer.rules.link_open = (tokens, index, options, _env, self) => {
    const token = tokens[index];
    const href = String(token?.attrGet('href') ?? '');
    const match = /^@([^:]+):(.+)$/.exec(href);
    if (match == null) {
        linkClose = undefined;
        token?.attrSet('target', '_blank');
        token?.attrSet('rel', 'noopener noreferrer');
        return self.renderToken(tokens, index, options);
    }
    const [, kind = '', id = ''] = match;
    if (!isRefKind(kind)) {
        linkClose = '</span>';
        return '<span class="ref ref--unknown">';
    }
    const ref = escape(`${kind}:${id}`);
    if (NAVIGATION_KINDS.has(kind)) {
        linkClose = '</a>';
        return `<a class="ref ref--${kind}" href="#" data-ref="${ref}">`;
    }
    linkClose = '</button>';
    return `<button type="button" class="ref ref--${kind}" data-ref="${ref}">`;
};

markdown.renderer.rules.link_close = (tokens, index, options, _env, self) => {
    const close = linkClose;
    linkClose = undefined;
    return close ?? self.renderToken(tokens, index, options);
};

export function renderRichText(source: string): string {
    return markdown.render(source);
}

/** Parse the `data-ref` of a clicked reference. */
export function parseRef(value: string): { kind: string; id: string; ids: string[] } | null {
    const separator = value.indexOf(':');
    if (separator <= 0) {
        return null;
    }
    const kind = value.slice(0, separator);
    const id = value.slice(separator + 1);
    return { kind, id, ids: refIds(kind, id) };
}

/** The targets of a `data-ref`, one `kind:id` each. */
export function refKeys(value: string): string[] {
    const ref = parseRef(value);
    return ref == null ? [] : ref.ids.map((id) => `${ref.kind}:${id}`);
}
