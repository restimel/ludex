import type { Query } from './config';

/* The open component or term card, kept in the URL query as `d=comp:chef`. */

export type Detail = { kind: 'comp' | 'term'; id: string };

export function detailFromQuery(query: Query): Detail | null {
    const raw = query.d;
    const value = Array.isArray(raw) ? raw[0] : raw;
    const match = /^(comp|term):(.+)$/.exec(value ?? '');
    return match == null ? null : { kind: match[1] as Detail['kind'], id: match[2] ?? '' };
}

export function detailToQuery(detail: Detail | null): string | undefined {
    return detail == null ? undefined : `${detail.kind}:${detail.id}`;
}
