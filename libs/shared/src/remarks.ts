export const REMARK_KINDS = ['wish', 'bug', 'note'] as const;
export type RemarkKind = (typeof REMARK_KINDS)[number];

export const MAX_REMARK_TEXT_LENGTH = 2000;

export interface RemarkTarget {
    component?: string;
    label?: string;
    text?: string;
    path?: string;
}

export interface RemarkContext {
    version?: string;
    commit?: string;
    userAgent?: string;
    viewport?: string;
    language?: string;
    theme?: string;
    skin?: string;
    installed?: boolean;
    online?: boolean;
    waitingChanges?: number;
    recentMessages?: Array<string>;
}

export type IssueStage =
    | 'sent'
    | 'investigating'
    | 'needsAnswers'
    | 'tooLarge'
    | 'notPossible'
    | 'notABug'
    | 'review'
    | 'merged'
    | 'released'
    | 'live'
    | 'closed';

export interface IssueProgress {
    stage: IssueStage;
    pullRequest?: { number: number; title: string; url: string };
    version?: string;
}

export interface IssueOptions {
    includeDevice: boolean;
    includeAccount: boolean;
    investigate: boolean;
}

export interface IssueDraft {
    title: string;
    body: string;
    labels: Array<string>;
}

export interface IssuePreview extends IssueDraft {
    revision: string;
}

export interface IssueSending extends IssueOptions {
    revision: string;
}
