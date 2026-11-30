import { Injectable, Logger } from '@nestjs/common';

import { AppConfig } from '../../config/app.config';
import { genuineEmail, readIdToken } from '../rules/session';

@Injectable()
export class GoogleLoginService {
    private readonly logger = new Logger('Auth');

    constructor(private readonly config: AppConfig) {}

    public async emailFor(code: string): Promise<string | undefined> {
        try {
            const answer = await fetch(this.config.googleTokenUrl, {
                method: 'POST',
                headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
                body: new URLSearchParams({
                    code,
                    client_id: this.config.googleClientId,
                    client_secret: this.config.googleClientSecret,
                    redirect_uri: this.config.redirectUri,
                    grant_type: 'authorization_code'
                })
            });
            const tokens = (await answer.json()) as { id_token?: string; error?: string };
            if (!answer.ok || !tokens.id_token) {
                this.logger.warn(`Google refused the login code: ${tokens.error ?? answer.status}`);
                return undefined;
            }

            return genuineEmail(readIdToken(tokens.id_token), this.config.googleClientId);
        } catch (error) {
            this.logger.warn(`Google could not be reached for the login: ${error}`);
            return undefined;
        }
    }
}
