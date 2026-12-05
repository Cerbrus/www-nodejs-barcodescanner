const radius = /^((var\(--radius-[a-z0-9]+\)|0|50%)\s*)+$/;

export default {
    customSyntax: 'postcss-scss',
    ignoreFiles: ['apps/product-front/src/styles/themes/**'],
    rules: {
        'color-no-hex': true,
        'color-named': 'never',
        'function-disallowed-list': ['rgb', 'rgba', 'hsl', 'hsla', 'hwb', 'lab', 'lch', 'oklab', 'oklch'],
        'declaration-property-value-allowed-list': {
            'font-size': [/^var\(--(text|icon)-[a-z0-9]+\)$/, /^[0-9.]+(em|cqw|pt)$/],
            'font-weight': [/^var\(--font-weight-[a-z]+\)$/],
            'border-radius': [radius],
            'box-shadow': [/var\(--/, 'none']
        },
        'declaration-property-value-disallowed-list': {
            '/^border(-(top|right|bottom|left))?(-width)?$/': [/\d+px/]
        }
    }
};
