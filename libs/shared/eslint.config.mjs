import baseConfig from '../../eslint.config.mjs';

const plainTypeScript = {
    group: ['@angular/*', '@nestjs/*', 'typeorm', '**/apps/**'],
    message: 'The shared library is plain TypeScript: no Angular, NestJS, TypeORM or app code.'
};

export default [
    ...baseConfig,
    {
        files: ['**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        plainTypeScript,
                        {
                            group: ['fs', 'path', 'crypto', 'node:*'],
                            message:
                                'The shared library also runs in the browser: no Node built-ins outside spec files.'
                        }
                    ]
                }
            ]
        },
        ignores: ['**/*.spec.ts']
    },
    {
        files: ['**/*.spec.ts'],
        rules: {
            'no-restricted-imports': ['error', { patterns: [plainTypeScript] }],
            'max-lines-per-function': 'off'
        }
    }
];
