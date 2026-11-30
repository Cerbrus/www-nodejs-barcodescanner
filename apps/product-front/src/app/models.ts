import {
    EventSound,
    IssueProgress,
    ListState,
    NameProposal,
    ProductSuggestion,
    RecipeCategory,
    RecipeIngredient,
    RemarkContext,
    RemarkKind,
    RemarkTarget,
    ScanResult,
    ScanSource,
    Sound
} from '@barcodescanner/shared';

export interface Section {
    id: string;
    name: string;
    sortOrder: number;
    emoji?: string;
}

export interface CatalogItem {
    id: number;
    name: string;
    sectionId: string;
    icon?: string;
    emoji?: string;
    custom: boolean;
    draft: boolean;
    stocked?: boolean;
    defaultIcon?: string;
    recipeCount?: number;
    section?: Section;
    barcodes?: Array<Barcode>;
}

export interface Barcode {
    code: string;
    proposal?: NameProposal;
    proposing?: boolean;
    catalogItemId?: number;
    catalogItem?: CatalogItem;
    note?: string;
    suggestions?: Array<ProductSuggestion>;
    lookupFailed?: Array<string>;
    scanCount: number;
    lastScannedAt?: string;
}

export interface ListEntry {
    id: string;
    catalogItemId: number;
    catalogItem: CatalogItem;
    state: ListState;
    quantity: number;
    note: string;
    updatedAt: string;
}

export interface Scan {
    id: number;
    code: string;
    source: ScanSource;
    result: ScanResult;
    createdAt: string;
    undoneAt?: string;
    catalogItemId?: number;
    note?: string;
    title?: string;
    changes?: Array<ScanChange>;
}

export interface ScanChange {
    catalogItemId: number;
    note: string;
    quantity: number;
}

export interface Recipe {
    id: number;
    name: string;
    description: string;
    category: RecipeCategory;
    sourceUrl?: string;
    picture?: string;
    ingredients: Array<RecipeIngredient>;
}

export interface ScannedRecipeCode {
    code: string;
    save: boolean;
}

export interface RecipeInput {
    name: string;
    description: string;
    category: RecipeCategory;
    sourceUrl: string;
    ingredients: Array<RecipeIngredient>;
}

export interface Release {
    version: string;
    released: string;
    summary: string;
    notes: Array<string>;
}

export interface Health {
    status: string;
    version: string;
    commit?: string;
    builtAt?: string;
}

export interface PushSubscriptionInput {
    endpoint: string;
    p256dh?: string;
    auth?: string;
    language?: string;
    origin?: string;
}

export interface FeedbackSettings {
    events: Array<EventSound>;
    sounds: Array<Sound>;
}

export interface RemarkInput {
    kind: RemarkKind;
    text: string;
    page: string;
    target?: RemarkTarget;
    context?: RemarkContext;
    writtenAt?: string;
}

export interface Remark {
    id: number;
    kind: RemarkKind;
    text: string;
    state: 'open' | 'closed' | 'rejected';
    page: string;
    target?: RemarkTarget | null;
    context?: RemarkContext | null;
    account: string;
    createdAt: string;
    closedAt?: string | null;
    issueNumber?: number | null;
    issueUrl?: string | null;
    progress?: IssueProgress;
}

export interface RemarkList {
    remarks: Array<Remark>;
    canSendToGitHub: boolean;
}
