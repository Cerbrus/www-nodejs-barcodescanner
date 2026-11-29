import { createServer } from 'node:http';

const row = (line, newName, sectionId, emoji, note) => ({
    line,
    productId: 0,
    newName,
    sectionId,
    icon: '',
    emoji,
    quantity: 1,
    note
});

export const IMPORTED_RECIPE = {
    found: true,
    name: 'Harissasoep',
    description: '1. Alles **koken**.',
    category: 'dinner',
    ingredients: [
        row('400 g kikkererwten', 'Kikkererwten', 'graanproducten', '🫘', '400g'),
        row('2 el harissa', 'Harissa', 'ingredienten-kruiden', '🌶️', '2el'),
        row('1 blik gepelde tomaten', 'Gepelde tomaten', 'fruit-groenten', '🍅', '')
    ]
};

export const PROPOSED_PRODUCT = {
    productId: 0,
    newName: 'Kokoswater',
    note: 'Ongezoet',
    sectionId: 'dranken',
    icon: 'water'
};

const answerTo = (body) =>
    JSON.parse(body).response_format?.schema?.properties?.productId ? PROPOSED_PRODUCT : IMPORTED_RECIPE;

export async function serveGemini() {
    const server = createServer((request, response) => {
        const chunks = [];
        request.on('data', (chunk) => chunks.push(chunk));
        request.on('end', () => {
            if (request.method !== 'POST' || request.url !== '/interactions') {
                response.writeHead(404).end();
                return;
            }
            const answer = answerTo(Buffer.concat(chunks).toString());
            response.writeHead(200, { 'Content-Type': 'application/json' }).end(
                JSON.stringify({
                    steps: [{ type: 'model_output', content: [{ type: 'text', text: JSON.stringify(answer) }] }]
                })
            );
        });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    return `http://127.0.0.1:${server.address().port}`;
}
