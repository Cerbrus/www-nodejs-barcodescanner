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

export async function serveGemini() {
    const server = createServer((request, response) => {
        request.resume();
        request.on('end', () => {
            if (request.method !== 'POST' || request.url !== '/interactions') {
                response.writeHead(404).end();
                return;
            }
            response.writeHead(200, { 'Content-Type': 'application/json' }).end(
                JSON.stringify({
                    steps: [
                        { type: 'model_output', content: [{ type: 'text', text: JSON.stringify(IMPORTED_RECIPE) }] }
                    ]
                })
            );
        });
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));

    return `http://127.0.0.1:${server.address().port}`;
}
