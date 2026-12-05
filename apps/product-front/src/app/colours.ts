export const READABLE_CONTRAST = 4.5;

export interface Rgb {
    red: number;
    green: number;
    blue: number;
}

const NUMBER = /-?\d*\.?\d+(?:e-?\d+)?/g;
const OPAQUE = 1;
const CHANNEL_MAX = 255;
const HEX_BASE = 16;
const LINEAR_LIMIT = 0.04045;
const LUMINANCE_OFFSET = 0.05;

export function parseColour(colour: string): Rgb | undefined {
    const srgb = colour.startsWith('color(srgb ');

    if (!srgb && !colour.startsWith('rgb')) {
        return undefined;
    }

    const [red, green, blue, alpha = OPAQUE] = (colour.match(NUMBER) ?? []).map(Number);

    if (blue === undefined || alpha < OPAQUE) {
        return undefined;
    }

    const scale = srgb ? CHANNEL_MAX : 1;
    return { red: Math.round(red * scale), green: Math.round(green * scale), blue: Math.round(blue * scale) };
}

export function toHex({ red, green, blue }: Rgb): string {
    return `#${[red, green, blue].map((channel) => channel.toString(HEX_BASE).padStart(2, '0')).join('')}`;
}

function luminance({ red, green, blue }: Rgb): number {
    const [r, g, b] = [red, green, blue].map((channel) => {
        const value = channel / CHANNEL_MAX;
        return value <= LINEAR_LIMIT ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export function mix(first: Rgb, second: Rgb, share: number): Rgb {
    const blend = (a: number, b: number): number => Math.round(a * share + b * (1 - share));
    return {
        red: blend(first.red, second.red),
        green: blend(first.green, second.green),
        blue: blend(first.blue, second.blue)
    };
}

export function contrast(first: Rgb, second: Rgb): number {
    const [darker, lighter] = [luminance(first), luminance(second)].sort((a, b) => a - b);
    return (lighter + LUMINANCE_OFFSET) / (darker + LUMINANCE_OFFSET);
}
