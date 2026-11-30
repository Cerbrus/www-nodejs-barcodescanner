import { hasExactName, matchesName } from './name-search';

describe('matchesName', () => {
    it('finds a name by a part of it, whatever the case, accents or spaces', () => {
        expect(matchesName('Crème fraîche', 'creme')).toBe(true);
        expect(matchesName('Crème fraîche', ' FRAICHE ')).toBe(true);
        expect(matchesName('Halfvolle  melk', 'halfvolle melk')).toBe(true);
    });

    it('does not find a name that does not hold the term', () => {
        expect(matchesName('Melk', 'kaas')).toBe(false);
    });
});

describe('hasExactName', () => {
    const items = [{ name: 'Crème fraîche' }, { name: 'Melk' }];

    it('knows a name that only differs in case, accents or spaces', () => {
        expect(hasExactName(items, 'creme  FRAICHE ')).toBe(true);
        expect(hasExactName(items, 'melk')).toBe(true);
    });

    it('does not take a part of a name for the name', () => {
        expect(hasExactName(items, 'Mel')).toBe(false);
    });
});
