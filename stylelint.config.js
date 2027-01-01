/*
 * Every color, size and spacing comes from the design tokens in
 * packages/ui/src/styles/tokens.css. Components never hard-code those
 * values, so two elements with the same meaning always look the same.
 * Only the tokens file is allowed to define them.
 */
const TOKEN_PROPERTIES = [
    '/color$/',
    'background',
    'fill',
    'stroke',
    'font-size',
    'font-family',
    'font-weight',
    'line-height',
    '/^margin/',
    '/^padding/',
    'gap',
    'row-gap',
    'column-gap',
    '/radius$/',
    'box-shadow',
    'z-index',
];

export default {
    extends: ['stylelint-config-standard', 'stylelint-config-recommended-vue'],
    plugins: ['stylelint-declaration-strict-value'],
    ignoreFiles: ['**/dist/**', '**/coverage/**', '**/node_modules/**'],
    rules: {
        /* BEM: block, block__element, block--modifier, all in kebab-case. */
        'selector-class-pattern': [
            '^[a-z][a-z0-9]*(-[a-z0-9]+)*(__[a-z0-9]+(-[a-z0-9]+)*)?(--[a-z0-9]+(-[a-z0-9]+)*)?$',
            { message: 'Expected a BEM class name in kebab-case' },
        ],
        'color-named': 'never',
        'color-no-hex': true,
        'scale-unlimited/declaration-strict-value': [
            TOKEN_PROPERTIES,
            {
                ignoreValues: [
                    '0',
                    'auto',
                    'none',
                    'inherit',
                    'initial',
                    'unset',
                    'transparent',
                    'currentcolor',
                    'normal',
                ],
                ignoreFunctions: false,
            },
        ],
    },
    overrides: [
        {
            files: ['**/styles/tokens.css'],
            rules: {
                'color-no-hex': null,
                'scale-unlimited/declaration-strict-value': null,
            },
        },
    ],
};
