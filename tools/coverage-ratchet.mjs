import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const BASELINE = 'coverage-baseline.json';
const PROJECTS = {
    'api-unit': 'coverage/api-unit.lcov',
    'api-integration': 'coverage/api-integration.lcov',
    shared: 'coverage/shared.lcov',
    web: 'coverage/product-front/lcov.info',
    agent: 'coverage/agent.lcov'
};
const METRICS = {
    lines: ['LH', 'LF'],
    branches: ['BRH', 'BRF'],
    functions: ['FNH', 'FNF']
};

const [command, ...named] = process.argv.slice(2);
const projects = named.length ? named : Object.keys(PROJECTS);

const fail = (message) => {
    console.error(message);
    process.exit(1);
};

const unknown = projects.filter((project) => !PROJECTS[project]);
if (unknown.length) {
    fail(`Unknown project(s): ${unknown.join(', ')}. Known: ${Object.keys(PROJECTS).join(', ')}`);
}

const percent = (covered, total) => (total ? Math.floor((covered / total) * 10_000) / 100 : 100);

const measure = (project) => {
    const file = PROJECTS[project];
    if (!existsSync(file)) {
        return undefined;
    }
    const totals = {};
    for (const line of readFileSync(file, 'utf8').split(/\r?\n/)) {
        const [key, value] = line.split(':');
        if (Object.values(METRICS).flat().includes(key)) {
            totals[key] = (totals[key] ?? 0) + Number(value);
        }
    }
    return Object.fromEntries(
        Object.entries(METRICS).map(([metric, [covered, total]]) => [
            metric,
            percent(totals[covered] ?? 0, totals[total] ?? 0)
        ])
    );
};

const readBaseline = () => (existsSync(BASELINE) ? JSON.parse(readFileSync(BASELINE, 'utf8')) : undefined);

const drops = (project, current, floor) =>
    Object.keys(METRICS)
        .filter((metric) => current[metric] < (floor?.[metric] ?? 0))
        .map((metric) => `${project} ${metric}: ${current[metric]}% is below the baseline of ${floor[metric]}%`);

const check = () => {
    const baseline = readBaseline();
    if (!baseline) {
        console.log(`No ${BASELINE} yet; nothing to compare with.`);
        return;
    }
    const found = projects.flatMap((project) => {
        const current = measure(project);
        if (!current) {
            return [`${project}: no coverage report at ${PROJECTS[project]}`];
        }
        console.log(`${project}: ${JSON.stringify(current)}, baseline ${JSON.stringify(baseline[project] ?? {})}`);
        return drops(project, current, baseline[project]);
    });
    if (found.length) {
        fail(`Coverage went down:\n${found.join('\n')}`);
    }
};

const raise = () => {
    const baseline = readBaseline() ?? {};
    for (const project of projects) {
        const current = measure(project);
        if (!current) {
            console.log(`${project}: no coverage report at ${PROJECTS[project]}; its baseline stays.`);
            continue;
        }
        drops(project, current, baseline[project]).forEach((drop) => console.log(drop));
        baseline[project] = Object.fromEntries(
            Object.keys(METRICS).map((metric) => [metric, Math.max(current[metric], baseline[project]?.[metric] ?? 0)])
        );
    }
    writeFileSync(BASELINE, `${JSON.stringify(baseline, undefined, 4)}\n`);
    console.log(`Wrote ${BASELINE}:\n${JSON.stringify(baseline, undefined, 4)}`);
};

if (command === 'check') {
    check();
} else if (command === 'raise') {
    raise();
} else {
    fail('Use: node tools/coverage-ratchet.mjs check|raise [project ...]');
}
