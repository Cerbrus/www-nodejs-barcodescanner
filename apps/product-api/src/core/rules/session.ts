import { createHmac, timingSafeEqual } from 'crypto';

export interface Session {
    email: string;
    issuedAt: number;
    expiresAt: number;
    loginAt?: number;
}

export interface GoogleIdentity {
    aud?: string;
    iss?: string;
    email?: string;
    email_verified?: boolean;
}

export const SESSION_COOKIE = 'session';
export const SESSION_LIFETIME_SECONDS = 90 * 24 * 60 * 60;
export const SESSION_RENEW_AFTER_SECONDS = 24 * 60 * 60;
export const LOGIN_LIFETIME_SECONDS = 365 * 24 * 60 * 60;

const GOOGLE_ISSUERS = ['https://accounts.google.com', 'accounts.google.com'];

export function safeEqual(left: string, right: string): boolean {
    const a = Buffer.from(left);
    const b = Buffer.from(right);

    return a.length === b.length && timingSafeEqual(a, b);
}

export function newSession(email: string, now: Date, loginAt?: number): Session {
    const issuedAt = Math.floor(now.getTime() / 1000);
    const since = loginAt ?? issuedAt;

    return {
        email,
        issuedAt,
        expiresAt: Math.min(issuedAt + SESSION_LIFETIME_SECONDS, since + LOGIN_LIFETIME_SECONDS),
        loginAt: since
    };
}

export function renewal(session: Session, now: Date): Session | undefined {
    const due = now.getTime() / 1000 - session.issuedAt > SESSION_RENEW_AFTER_SECONDS;

    return due ? newSession(session.email, now, session.loginAt ?? session.issuedAt) : undefined;
}

export function isEnded(session: Session, endedAt?: number): boolean {
    return endedAt !== undefined && session.issuedAt <= endedAt;
}

export function signSession(session: Session, secret: string): string {
    const payload = Buffer.from(JSON.stringify(session)).toString('base64url');

    return `${payload}.${signature(payload, secret)}`;
}

export function verifySession(token: string | undefined, secret: string, now: Date): Session | undefined {
    const [payload, signed] = (token ?? '').split('.');
    if (!payload || !signed || !safeEqual(signed, signature(payload, secret))) {
        return undefined;
    }

    try {
        const session = JSON.parse(Buffer.from(payload, 'base64url').toString()) as Session;
        const valid = typeof session.email === 'string' && session.expiresAt > now.getTime() / 1000;

        return valid ? session : undefined;
    } catch {
        return undefined;
    }
}

export function parseCookies(header?: string): Record<string, string> {
    return Object.fromEntries(
        (header ?? '')
            .split(';')
            .map((part) => part.trim())
            .filter((part) => part.includes('='))
            .map((part) => [part.slice(0, part.indexOf('=')), decodeURIComponent(part.slice(part.indexOf('=') + 1))])
    );
}

export function isAllowedEmail(email: string, allowed: Array<string>): boolean {
    return allowed.includes(email.trim().toLowerCase());
}

export function readIdToken(token?: string): GoogleIdentity | undefined {
    try {
        const identity: unknown = JSON.parse(Buffer.from(token?.split('.')[1] ?? '', 'base64url').toString());

        return identity && typeof identity === 'object' ? (identity as GoogleIdentity) : undefined;
    } catch {
        return undefined;
    }
}

export function genuineEmail(identity: GoogleIdentity | undefined, clientId: string): string | undefined {
    const genuine =
        clientId &&
        identity?.aud === clientId &&
        GOOGLE_ISSUERS.includes(identity.iss ?? '') &&
        identity.email_verified === true &&
        typeof identity.email === 'string';

    return genuine ? identity.email?.trim().toLowerCase() || undefined : undefined;
}

function signature(payload: string, secret: string): string {
    return createHmac('sha256', secret).update(payload).digest('base64url');
}
