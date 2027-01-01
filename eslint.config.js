import pluginVue from 'eslint-plugin-vue';
import { defineConfigWithVueTs, vueTsConfigs } from '@vue/eslint-config-typescript';
import skipFormatting from '@vue/eslint-config-prettier/skip-formatting';
import comments from '@eslint-community/eslint-plugin-eslint-comments/configs';
import vueA11y from 'eslint-plugin-vuejs-accessibility';
import stylistic from '@stylistic/eslint-plugin';

/*
 * Flat config, taken from Qlaq. `skipFormatting` must stay last: it disables
 * every rule that would fight Prettier, so linting is about correctness and
 * Prettier owns formatting.
 */
export default defineConfigWithVueTs(
    {
        name: 'app/files-to-lint',
        files: ['**/*.{ts,mts,tsx,vue}'],
    },
    {
        name: 'app/files-to-ignore',
        /*
         * Tool configs written in JS are not part of any tsconfig, so the
         * type-aware parser cannot resolve them.
         */
        ignores: [
            '**/dist/**',
            '**/coverage/**',
            'eslint.config.js',
            'stylelint.config.js',
            '.claude/**',
        ],
    },
    pluginVue.configs['flat/recommended'],
    vueTsConfigs.recommendedTypeChecked,
    comments.recommended,
    ...vueA11y.configs['flat/recommended'],
    {
        name: 'app/a11y-rules',
        rules: {
            /* A label wrapping its control is valid HTML; the default also demands id + for. */
            'vuejs-accessibility/label-has-for': [
                'error',
                { required: { some: ['nesting', 'id'] } },
            ],
        },
    },
    {
        name: 'app/rules',
        languageOptions: {
            parserOptions: {
                projectService: true,
                tsconfigRootDir: import.meta.dirname,
            },
        },
        plugins: { '@stylistic': stylistic },
        rules: {
            /* TypeScript */
            '@typescript-eslint/no-explicit-any': 'error',
            '@typescript-eslint/consistent-type-imports': 'error',
            '@typescript-eslint/no-floating-promises': 'error',
            '@typescript-eslint/no-non-null-assertion': 'error',

            /* Vue */
            'vue/multi-word-component-names': 'off',
            'vue/block-order': ['error', { order: ['template', 'script', 'style'] }],
            'vue/component-api-style': ['error', ['script-setup']],
            'vue/define-macros-order': ['error', { order: ['defineProps', 'defineEmits'] }],
            /* All user-visible text goes through vue-i18n. */
            'vue/no-bare-strings-in-template': 'error',

            /* General JS */
            eqeqeq: ['error', 'always', { null: 'ignore' }],
            'prefer-const': 'error',
            'no-var': 'error',
            /* Ban console.log/info/debug; warn/error are the app's logging channel. */
            'no-console': ['error', { allow: ['warn', 'error'] }],
            /* 't' is the conventional vue-i18n translate binding. */
            'id-length': [
                'error',
                { min: 2, exceptions: ['x', 'y', '_', 't'], properties: 'never' },
            ],

            /* Comments */
            '@eslint-community/eslint-comments/require-description': 'error',
            '@stylistic/multiline-comment-style': ['error', 'starred-block'],
        },
    },
    {
        name: 'app/declaration-files',
        /* Ambient .d.ts files are boilerplate: relax the rules that fight them. */
        files: ['**/*.d.ts'],
        rules: {
            '@stylistic/multiline-comment-style': 'off',
            '@typescript-eslint/no-empty-object-type': 'off',
            '@typescript-eslint/no-explicit-any': 'off',
        },
    },
    skipFormatting,
    {
        /*
         * Re-enable curly after skipFormatting, which turns it off as a
         * possible Prettier conflict. 'all' does not conflict (Prettier never
         * adds or removes braces), and we want braces everywhere.
         */
        name: 'app/curly',
        rules: { curly: ['error', 'all'] },
    },
);
