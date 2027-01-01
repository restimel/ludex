import { z } from 'zod';
import { Package, SourceIndex } from './schema.ts';

/*
 * JSON Schemas generated from the zod schema, for editors (completion and
 * checks while writing a ludex.json) and for tools outside TypeScript.
 * `npm run ludex -- schema` writes them to packages/format/schema/.
 */
export const SCHEMA_FILES = {
    'ludex.schema.json': Package,
    'index.schema.json': SourceIndex,
} as const;

export function jsonSchemas(): Record<keyof typeof SCHEMA_FILES, string> {
    const render = (schema: z.ZodType): string =>
        `${JSON.stringify(z.toJSONSchema(schema, { io: 'input', unrepresentable: 'any' }), null, 2)}\n`;
    return {
        'ludex.schema.json': render(SCHEMA_FILES['ludex.schema.json']),
        'index.schema.json': render(SCHEMA_FILES['index.schema.json']),
    };
}
