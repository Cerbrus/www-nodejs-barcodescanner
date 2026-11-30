import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const WORKFLOWS = '.github/workflows';

const version = readFileSync('.nvmrc', 'utf8').trim();
const problems = [];

const images = [...readFileSync('Dockerfile', 'utf8').matchAll(/^FROM node:(\S+)/gm)].map((match) => match[1]);
if (!images.length) {
    problems.push('Dockerfile has no FROM node line');
}
for (const image of images.filter((image) => !image.startsWith(`${version}-slim`))) {
    problems.push(`Dockerfile uses node:${image}, .nvmrc says ${version}`);
}

const types = JSON.parse(readFileSync('package.json', 'utf8')).devDependencies['@types/node'] ?? '';
if (types.replace(/^\D*/, '').split('.')[0] !== version) {
    problems.push(`package.json has @types/node ${types}, .nvmrc says ${version}`);
}

for (const file of readdirSync(WORKFLOWS).filter((name) => /\.ya?ml$/.test(name))) {
    const lines = readFileSync(join(WORKFLOWS, file), 'utf8').split('\n');
    lines.forEach((line, index) => {
        if (/^\s*node-version:/.test(line)) {
            problems.push(`${WORKFLOWS}/${file}:${index + 1} sets node-version; use node-version-file: .nvmrc`);
        }
    });
}

if (problems.length) {
    console.error(problems.join('\n'));
    process.exit(1);
}
console.log(`Node ${version} in .nvmrc, the Dockerfile, @types/node and the workflows`);
