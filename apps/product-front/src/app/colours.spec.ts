import { contrast, mix, parseColour, toHex } from './colours';

describe('colours', () => {
    it('reads the colours a browser computes', () => {
        expect(parseColour('rgb(28, 35, 48)')).toEqual({ red: 28, green: 35, blue: 48 });
        expect(parseColour('rgba(255, 255, 255, 1)')).toEqual({ red: 255, green: 255, blue: 255 });
        expect(parseColour('color(srgb 1 0.5 0)')).toEqual({ red: 255, green: 128, blue: 0 });
    });

    it('reads nothing from a see-through colour or one it does not know', () => {
        expect(parseColour('rgba(0, 0, 0, 0.45)')).toBeUndefined();
        expect(parseColour('color(srgb 0 0 0 / 0.5)')).toBeUndefined();
        expect(parseColour('oklch(0.5 0.1 200)')).toBeUndefined();
        expect(parseColour('')).toBeUndefined();
    });

    it('writes a colour as hex', () => {
        expect(toHex({ red: 220, green: 38, blue: 6 })).toBe('#dc2606');
    });

    it('mixes two colours by the share of the first', () => {
        expect(mix({ red: 255, green: 0, blue: 100 }, { red: 0, green: 255, blue: 100 }, 0.25)).toEqual({
            red: 64,
            green: 191,
            blue: 100
        });
    });

    it('measures contrast as WCAG does, in either order', () => {
        const black = { red: 0, green: 0, blue: 0 };
        const white = { red: 255, green: 255, blue: 255 };
        expect(contrast(black, white)).toBeCloseTo(21);
        expect(contrast(white, black)).toBeCloseTo(21);
        expect(contrast(white, { red: 107, green: 114, blue: 128 })).toBeCloseTo(4.83, 1);
    });
});
