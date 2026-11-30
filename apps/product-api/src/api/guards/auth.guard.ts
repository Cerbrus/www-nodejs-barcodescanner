import {
    CanActivate,
    ExecutionContext,
    ForbiddenException,
    Injectable,
    ServiceUnavailableException,
    UnauthorizedException
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';

import { AppConfig } from '../../config/app.config';
import { safeEqual } from '../../core/rules/session';
import { SessionService } from '../../core/services/session.service';
import { CallerRequest, cookieHeader } from '../http';
import { AGENT_ROUTE } from './agent.decorator';
import { OWNER_ROUTE } from './owner.decorator';
import { PUBLIC_ROUTE } from './public.decorator';

const AGENT_TOKEN_HEADER = 'x-agent-token';
const READ_METHODS = ['GET', 'HEAD', 'OPTIONS'];

@Injectable()
export class AuthGuard implements CanActivate {
    constructor(
        private readonly config: AppConfig,
        private readonly sessions: SessionService,
        private readonly reflector: Reflector
    ) {}

    public canActivate(context: ExecutionContext): boolean {
        const request = context.switchToHttp().getRequest<CallerRequest>();
        const agentToken = request.headers[AGENT_TOKEN_HEADER];
        const targets = [context.getHandler(), context.getClass()];

        if (this.config.loginOff) {
            request.caller = agentToken === undefined ? 'user' : 'agent';
            return true;
        }
        if (!this.config.loginEnabled) {
            throw new ServiceUnavailableException('Login is not set up: GOOGLE_CLIENT_ID is empty');
        }
        if (this.reflector.getAllAndOverride<boolean>(PUBLIC_ROUTE, targets)) {
            return true;
        }

        if (this.config.agentToken && typeof agentToken === 'string' && safeEqual(agentToken, this.config.agentToken)) {
            if (!this.reflector.getAllAndOverride<boolean>(AGENT_ROUTE, targets)) {
                throw new ForbiddenException('Not open to the hardware agent');
            }
            request.caller = 'agent';
            return true;
        }

        const session = this.sessions.read(cookieHeader(request));
        if (!session) {
            throw new UnauthorizedException('Log in first');
        }
        const owner = this.sessions.isOwner(session.email);
        if (this.reflector.getAllAndOverride<boolean>(OWNER_ROUTE, targets) && !owner) {
            throw new ForbiddenException('Only for the owner');
        }

        const origin = request.headers['origin'];
        if (!READ_METHODS.includes(request.method) && origin && origin !== this.config.publicUrl) {
            throw new ForbiddenException('Request from another site');
        }
        request.caller = 'user';
        request.account = { email: session.email.toLowerCase(), owner };

        return true;
    }
}
