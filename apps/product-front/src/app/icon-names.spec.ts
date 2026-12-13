import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

import { ICON_NAMES } from './icon-names';

const SOURCE_FOLDER = join(process.cwd(), 'apps/product-front/src');
const ICON_ELEMENT = /<app-icon\b[^>]*?\s(?:name="([a-z0-9_]+)"|\[name\]="([^"]*)")/g;
const ICON_FONT_CLASS = 'material-symbols-outlined';
const ICON_ATTRIBUTE = /\bsubmitIcon="([a-z0-9_]+)"/g;
const QUOTED_NAME = /'([a-z0-9_]+)'/g;
const COMPARED_VALUE = /[!=]==\s*'[^']*'/g;
const FONT_REQUEST = /fonts\.googleapis\.com\/css2\?family=Material\+Symbols\+Outlined[^']*/;

function sourceFiles(extension: string): Array<string> {
    return readdirSync(SOURCE_FOLDER, { recursive: true, encoding: 'utf-8' })
        .filter((file) => file.endsWith(extension))
        .map((file) => readFileSync(join(SOURCE_FOLDER, file), 'utf-8'));
}

function namesIn(expression: string): Array<string> {
    return Array.from(expression.replace(COMPARED_VALUE, '').matchAll(QUOTED_NAME), (match) => match[1]);
}

function namesInTemplates(): Array<string> {
    return sourceFiles('.html').flatMap((template) => [
        ...Array.from(template.matchAll(ICON_ELEMENT)).flatMap(([, name, expression]) =>
            name ? [name] : namesIn(expression)
        ),
        ...Array.from(template.matchAll(ICON_ATTRIBUTE), (match) => match[1])
    ]);
}

describe('the icons in the font request', () => {
    const listed: ReadonlyArray<string> = ICON_NAMES;

    it('shows every icon through app-icon, so no icon name ends up in what a screen reader says', () => {
        expect(sourceFiles('.html').filter((template) => template.includes(ICON_FONT_CLASS))).toEqual([]);
    });

    it('lists every icon a template shows', () => {
        const missing = namesInTemplates().filter((name) => !listed.includes(name));

        expect(Array.from(new Set(missing))).toEqual([]);
    });

    it('lists each icon once, in the order of the alphabet, as the font host wants it', () => {
        expect(listed).toEqual(Array.from(new Set(listed)).sort());
    });

    it('lists no icon that the app does not use', () => {
        const code = sourceFiles('.ts').join('\n');
        const inTemplates = namesInTemplates();

        expect(listed.filter((name) => !inTemplates.includes(name) && !code.includes(`'${name}'`))).toEqual([]);
    });

    it('asks the font host for exactly these icons, in one weight and size, outlined or filled', () => {
        const request = FONT_REQUEST.exec(readFileSync(join(SOURCE_FOLDER, 'styles.css'), 'utf-8'))?.[0];

        expect(request).toContain('opsz,wght,FILL,GRAD@24,400,0..1,0');
        expect(request).toMatch(new RegExp(`[?&]icon_names=${listed.join(',')}(&|$)`));
    });
});
