import baseConfig from '../../eslint.config.mjs';

const settingsThroughConfig = [
    {
        selector: "MemberExpression[object.name='process']",
        message: 'Read settings through AppConfig (src/config/app.config.ts), not from process.'
    },
    {
        selector: "VariableDeclarator[init.name='process']",
        message: 'Read settings through AppConfig (src/config/app.config.ts), not from process.'
    }
];

const layer = (folders, message) => ({
    group: folders.flatMap((folder) => [`**/${folder}`, `**/${folder}/**`]),
    message
});

export default [
    ...baseConfig,
    {
        files: ['**/*.ts'],
        rules: {
            'no-restricted-syntax': [
                'error',
                ...settingsThroughConfig,
                {
                    selector: "CallExpression[callee.property.name='transaction']",
                    message:
                        'Run transactions through TransactionRunner (src/data/transaction.runner.ts), which queues them.'
                }
            ]
        },
        ignores: ['src/config/app.config.ts', 'src/data/transaction.runner.ts', 'src/test/**', '**/*.spec.ts']
    },
    {
        files: ['src/data/transaction.runner.ts'],
        rules: {
            'no-restricted-syntax': ['error', ...settingsThroughConfig]
        }
    },
    {
        files: ['src/api/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        {
                            group: ['typeorm', '@nestjs/typeorm'],
                            message: 'api reaches the database only through the core services.'
                        }
                    ]
                }
            ]
        },
        ignores: ['**/*.spec.ts']
    },
    {
        files: ['src/core/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        layer(
                            ['api'],
                            'core must not import from api: dependencies point inward (api, then core, then data).'
                        )
                    ]
                }
            ]
        },
        ignores: ['**/*.spec.ts']
    },
    {
        files: ['src/data/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [
                        layer(
                            ['api', 'core'],
                            'data must not import from api or core: dependencies point inward (api, then core, then data).'
                        )
                    ]
                }
            ]
        },
        ignores: ['**/*.spec.ts']
    },
    {
        files: ['src/config/**/*.ts'],
        rules: {
            'no-restricted-imports': [
                'error',
                {
                    patterns: [layer(['api', 'core', 'data'], 'config must not import from the layers that read it.')]
                }
            ]
        },
        ignores: ['**/*.spec.ts']
    },
    {
        files: [
            'src/api/**/*.ts',
            'src/core/services/**/*.ts',
            'src/core/logging/**/*.ts',
            'src/data/entities/**/*.ts'
        ],
        rules: {
            'max-classes-per-file': ['error', 1]
        },
        ignores: ['**/*.spec.ts']
    },
    {
        files: ['**/*.spec.ts'],
        rules: {
            'max-lines-per-function': 'off'
        }
    },
    {
        ignores: ['**/*.config.js']
    }
];
