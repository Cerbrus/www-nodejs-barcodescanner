import angular from 'angular-eslint';
import tseslint from 'typescript-eslint';

import baseConfig from '../../eslint.config.mjs';

export default tseslint.config(
    ...baseConfig,
    {
        files: ['**/*.ts'],
        extends: [...angular.configs.tsRecommended],
        processor: angular.processInlineTemplates,
        rules: {
            '@angular-eslint/directive-selector': ['error', { type: 'attribute', prefix: 'app', style: 'camelCase' }],
            '@angular-eslint/component-selector': ['error', { type: 'element', prefix: 'app', style: 'kebab-case' }],
            '@angular-eslint/component-max-inline-declarations': ['error', { template: 0, styles: 0 }]
        }
    },
    {
        files: ['**/*.html'],
        extends: [...angular.configs.templateRecommended, ...angular.configs.templateAccessibility],
        rules: {
            '@angular-eslint/template/no-inline-styles': ['error', { allowNgStyle: false, allowBindToStyle: true }]
        }
    },
    {
        files: ['**/*.spec.ts'],
        rules: {
            'max-lines-per-function': 'off',
            '@angular-eslint/component-max-inline-declarations': 'off',
            '@typescript-eslint/explicit-function-return-type': 'off'
        }
    },
    {
        ignores: ['**/*.config.js']
    }
);
