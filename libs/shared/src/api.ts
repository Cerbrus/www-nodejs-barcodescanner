import { ListState } from './list';
import { ScanResult } from './scan';

export interface ScanOutcome {
    scanId: number;
    code: string;
    result: ScanResult;
    catalogItemId?: number;
    itemName?: string;
    note?: string;
    quantity?: number;
    title?: string;
    added?: number;
    unknown?: Array<number>;
}

export type LogLevel = 'debug' | 'info' | 'warning' | 'error';
export type LogSource = 'app' | 'agent' | 'phone';

export interface LogLine {
    id: number;
    time: string;
    source: LogSource;
    level: LogLevel;
    message: string;
}

export interface ListEntryChange {
    catalogItemId?: number;
    state?: ListState;
    quantity?: number;
    note?: string;
}

export interface CatalogItemInput {
    name?: string;
    sectionId?: string;
    icon?: string;
    emoji?: string;
    stocked?: boolean;
}

export interface RecipeOffer {
    id: number;
    name: string;
    createdAt: string;
    products: number;
    unknown: Array<number>;
    nameTaken: boolean;
}

export interface PushResult {
    sent: number;
    failed: number;
}

export type ScannerState = 'connected' | 'waiting';

export interface AgentStatus {
    agentOnline: boolean;
    agentSeenAt?: string;
    scanner?: ScannerState;
    device?: string;
    lastHandheldScanAt?: string;
}

export interface AuthState {
    enabled: boolean;
    authenticated: boolean;
    owner: boolean;
    email?: string;
}
