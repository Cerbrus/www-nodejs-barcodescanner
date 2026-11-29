export type ListState = 'to_buy' | 'recent';

export const MAX_NOTE_LENGTH = 200;

export const cleanNote = (note?: string | null): string => (note ?? '').trim();
