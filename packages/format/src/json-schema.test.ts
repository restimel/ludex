import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { jsonSchemas } from './json-schema.ts';

describe('JSON Schemas', () => {
    it.each(Object.entries(jsonSchemas()))('%s is up to date', (name, content) => {
        const file = readFileSync(new URL(`../schema/${name}`, import.meta.url), 'utf8');
        expect(file, 'Run "npm run ludex -- schema" and commit the result.').toBe(content);
    });
});
