import { AgentStatus, LogLine, ScanOutcome } from './api';
import { RemarkKind } from './remarks';
import { ScanSource } from './scan';
import { SoundStep } from './sounds';

export interface ScanEvent extends ScanOutcome {
    source?: ScanSource;
    undone?: true;
}

export type BarcodeEvent =
    | { code: string; catalogItemId: number | null }
    | { code: string; suggestions: number; failed: number }
    | { code: string; proposal: string | null }
    | { code: string; discarded: true };

export interface AppEvents {
    scan: ScanEvent;
    list: { entryId: string };
    barcode: BarcodeEvent;
    catalog: { catalogItemId: number; deleted?: true };
    log: LogLine;
    feedback: { name: string; steps: Array<SoundStep> };
    feedback_settings: { event?: string; soundId: string };
    agent: AgentStatus;
    remark: { id: number; kind: RemarkKind; fromOwner: boolean } | { id: number; changed: true };
    recipe: { recipeId: number; deleted?: true } | { offered: boolean };
    membership_card: { cardId: number; deleted?: true };
}

export type AppEventType = keyof AppEvents;
