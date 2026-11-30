import { randomBytes } from 'crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs';
import { dirname } from 'path';

import { Injectable, Logger } from '@nestjs/common';

import { AppConfig } from '../../config/app.config';
import {
    SESSION_COOKIE,
    Session,
    isAllowedEmail,
    isEnded,
    newSession,
    parseCookies,
    signSession,
    verifySession
} from '../rules/session';

const SECRET_BYTES = 48;

@Injectable()
export class SessionService {
    private readonly logger = new Logger('Auth');
    private storedSecret?: string;
    private storedEnds?: Record<string, number>;

    constructor(private readonly config: AppConfig) {
        if (config.loginOff) {
            this.logger.warn('LOGIN=off: login is off and the API is open to whoever can reach it');
            return;
        }
        if (!config.loginEnabled) {
            this.logger.error(
                'GOOGLE_CLIENT_ID is not set, and LOGIN=off is only for a copy without https or with ENVIRONMENT=development: every request is refused'
            );
            return;
        }

        if (config.missingLoginSettings.length) {
            this.logger.warn(`login is on but these settings are empty: ${config.missingLoginSettings.join(', ')}`);
        }
        this.logger.log(`login is on for ${config.allowedEmails.length} Google account(s)`);
    }

    public get secret(): string {
        if (this.storedSecret) {
            return this.storedSecret;
        }

        const path = this.config.sessionSecretPath;
        if (existsSync(path)) {
            this.storedSecret = readFileSync(path, 'utf-8').trim();
        } else {
            this.storedSecret = randomBytes(SECRET_BYTES).toString('base64url');
            mkdirSync(dirname(path), { recursive: true });
            writeFileSync(path, this.storedSecret, { mode: 0o600 });
            this.logger.log(`new session secret written to ${path}`);
        }

        return this.storedSecret;
    }

    public isAllowed(email: string): boolean {
        return isAllowedEmail(email, this.config.allowedEmails);
    }

    public isOwner(email: string): boolean {
        return this.config.loginOff || email.toLowerCase() === this.config.ownerEmail;
    }

    public issue(email: string): string {
        return this.sign(newSession(email, new Date()));
    }

    public sign(session: Session): string {
        return signSession(session, this.secret);
    }

    public read(cookieHeader?: string): Session | undefined {
        const session = verifySession(parseCookies(cookieHeader)[SESSION_COOKIE], this.secret, new Date());
        const valid =
            session && this.isAllowed(session.email) && !isEnded(session, this.ends[session.email.toLowerCase()]);

        return valid ? session : undefined;
    }

    public end(email: string, now = new Date()): void {
        const ends = { ...this.ends, [email.toLowerCase()]: Math.floor(now.getTime() / 1000) };
        mkdirSync(dirname(this.config.sessionEndsPath), { recursive: true });
        writeFileSync(this.config.sessionEndsPath, JSON.stringify(ends), { mode: 0o600 });
        this.storedEnds = ends;
        this.logger.log(`${email} logged out; earlier sessions of this account no longer count`);
    }

    private get ends(): Record<string, number> {
        if (!this.storedEnds) {
            try {
                this.storedEnds = JSON.parse(readFileSync(this.config.sessionEndsPath, 'utf-8')) as Record<
                    string,
                    number
                >;
            } catch {
                this.storedEnds = {};
            }
        }

        return this.storedEnds;
    }
}
