import { sourceNames } from './connectors';

describe('sourceNames', () => {
    it('names each known source and keeps the id of one it does not know', () => {
        expect(sourceNames(['ah', 'off', 'jumbo'])).toEqual(['Albert Heijn', 'Open Food Facts', 'jumbo']);
    });

    it('names nothing when no source is given', () => {
        expect(sourceNames()).toEqual([]);
    });
});
