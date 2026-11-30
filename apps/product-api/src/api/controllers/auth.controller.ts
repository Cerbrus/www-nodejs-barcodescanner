import { randomBytes } from 'crypto';

import { Controller, Get, HttpCode, Logger, Post, Query, Req, Res } from '@nestjs/common';

import { AppConfig } from '../../config/app.config';
import { SESSION_COOKIE, Session, newSession, parseCookies, renewal, safeEqual } from '../../core/rules/session';
import { GoogleLoginService } from '../../core/services/google-login.service';
import { SessionService } from '../../core/services/session.service';
import { Public } from '../guards/public.decorator';
import { CookieOptions, HttpRequest, HttpResponse, cookieHeader } from '../http';

interface AuthState {
    enabled: boolean;
    authenticated: boolean;
    owner: boolean;
    email?: string;
}

const STATE_COOKIE = 'oauth_state';
const STATE_LIFETIME_MILLISECONDS = 10 * 60 * 1000;
const GOOGLE_AUTH_URL = 'https://accounts.google.com/o/oauth2/v2/auth';
const LOGIN_PAGE = '/#/login';

@Public()
@Controller({ path: 'auth', version: '1' })
export class AuthController {
    private readonly logger = new Logger('Auth');

    constructor(
        private readonly config: AppConfig,
        private readonly sessions: SessionService,
        private readonly googleLogin: GoogleLoginService
    ) {}

    @Get('me')
    public me(@Req() request: HttpRequest, @Res({ passthrough: true }) response: HttpResponse): AuthState {
        if (!this.config.loginEnabled) {
            return { enabled: false, authenticated: true, owner: true };
        }

        const session = this.sessions.read(cookieHeader(request));
        const renewed = session && renewal(session, new Date());
        if (renewed) {
            this.setSession(response, renewed);
        }

        return {
            enabled: true,
            authenticated: session !== undefined,
            owner: session !== undefined && this.sessions.isOwner(session.email),
            email: session?.email
        };
    }

    @Get('google')
    public start(@Res() response: HttpResponse): void {
        if (!this.config.loginEnabled) {
            response.redirect('/');
            return;
        }

        const state = randomBytes(24).toString('base64url');
        response.cookie(STATE_COOKIE, state, { ...this.cookieOptions(), maxAge: STATE_LIFETIME_MILLISECONDS });
        const query = new URLSearchParams({
            client_id: this.config.googleClientId,
            redirect_uri: this.config.redirectUri,
            response_type: 'code',
            scope: 'openid email',
            prompt: 'select_account',
            state
        });
        response.redirect(`${GOOGLE_AUTH_URL}?${query}`);
    }

    @Get('google/callback')
    public async finish(
        @Req() request: HttpRequest,
        @Res() response: HttpResponse,
        @Query('code') code?: string,
        @Query('state') state?: string
    ): Promise<void> {
        const expectedState = parseCookies(cookieHeader(request))[STATE_COOKIE];
        response.clearCookie(STATE_COOKIE, this.cookieOptions());
        if (!code || !state || !expectedState || !safeEqual(state, expectedState)) {
            response.redirect(`${LOGIN_PAGE}?error=failed`);
            return;
        }

        const email = await this.googleLogin.emailFor(code);
        if (!email) {
            response.redirect(`${LOGIN_PAGE}?error=failed`);
            return;
        }
        if (!this.sessions.isAllowed(email)) {
            this.logger.warn(`login refused for ${email}: not in ALLOWED_EMAILS`);
            response.redirect(`${LOGIN_PAGE}?error=not_allowed`);
            return;
        }

        this.setSession(response, newSession(email, new Date()));
        this.logger.log(`${email} logged in`);
        response.redirect('/');
    }

    @Post('logout')
    @HttpCode(204)
    public logout(@Req() request: HttpRequest, @Res({ passthrough: true }) response: HttpResponse): void {
        const session = this.sessions.read(cookieHeader(request));
        if (session) {
            this.sessions.end(session.email);
        }
        response.clearCookie(SESSION_COOKIE, this.cookieOptions());
    }

    private setSession(response: HttpResponse, session: Session): void {
        response.cookie(SESSION_COOKIE, this.sessions.sign(session), {
            ...this.cookieOptions(),
            maxAge: session.expiresAt * 1000 - Date.now()
        });
    }

    private cookieOptions(): CookieOptions {
        return { httpOnly: true, sameSite: 'lax', secure: this.config.publicUrl.startsWith('https://'), path: '/' };
    }
}
