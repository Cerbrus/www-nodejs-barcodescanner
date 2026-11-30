import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = 'apps/product-front/src';
const CHECKED = /\.(component|page|service|directive|pipe|store)\.ts$/;

const COVERED_ELSEWHERE = {
    'app/components/remark-sheet/remark-pointer.directive.ts':
        'app/components/remark-sheet/remark-sheet.component.spec.ts',
    'app/pages/catalog/catalog.page.ts': 'app/pages/pages.spec.ts',
    'app/pages/history/history.page.ts': 'app/pages/pages.spec.ts',
    'app/pages/inbox/inbox.page.ts': 'app/pages/pages.spec.ts',
    'app/pages/log/log.page.ts': 'app/pages/pages.spec.ts',
    'app/pages/login/login.page.ts': 'app/pages/pages.spec.ts',
    'app/pages/sounds/sounds.page.ts': 'app/pages/pages.spec.ts',
    'app/pages/recipe/recipe-editor.component.ts': 'app/pages/recipe/recipe.page.spec.ts',
    'app/pages/recipe/recipe-view.component.ts': 'app/pages/recipe/recipe.page.spec.ts',
    'app/services/recipe-print.service.ts': 'app/components/recipe-print/recipe-print.component.spec.ts',
    'app/services/settings/settings.service.ts': 'app/providers/settings.provider.spec.ts',
    'app/services/toast.service.ts': 'app/components/toasts/toasts.component.spec.ts'
};

const files = readdirSync(ROOT, { recursive: true, encoding: 'utf-8' })
    .map((file) => file.replaceAll('\\', '/'))
    .filter((file) => CHECKED.test(file));

const problems = [
    ...files
        .filter((file) => !existsSync(join(ROOT, file.replace(/\.ts$/, '.spec.ts'))))
        .filter((file) => !COVERED_ELSEWHERE[file])
        .map((file) => `${file} has no ${file.replace(/^.*\//, '').replace(/\.ts$/, '.spec.ts')} next to it`),
    ...Object.entries(COVERED_ELSEWHERE)
        .filter(([file, spec]) => !files.includes(file) || !existsSync(join(ROOT, spec)))
        .map(([file, spec]) => `the list names ${file} as covered by ${spec}, but one of them is gone`),
    ...Object.keys(COVERED_ELSEWHERE)
        .filter((file) => existsSync(join(ROOT, file.replace(/\.ts$/, '.spec.ts'))))
        .map((file) => `${file} has a spec of its own now; take it off the list`)
];

if (problems.length) {
    console.error(`Every component, page, service, directive, pipe and store in ${ROOT} needs a spec next to it:`);
    problems.forEach((problem) => console.error(`- ${problem}`));
    process.exit(1);
}

console.log(`Specs next to files: ${files.length} files checked.`);
