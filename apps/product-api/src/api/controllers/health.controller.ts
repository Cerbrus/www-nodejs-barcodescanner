import { Controller, Get } from '@nestjs/common';

import { AppConfig } from '../../config/app.config';
import { HealthService } from '../../core/services/health.service';
import { Public } from '../guards/public.decorator';

interface HealthDto {
    status: 'ok';
    version: string;
    commit?: string;
    builtAt?: string;
}

@Public()
@Controller({ path: 'health', version: '1' })
export class HealthController {
    constructor(
        private readonly health: HealthService,
        private readonly config: AppConfig
    ) {}

    @Get()
    public async check(): Promise<HealthDto> {
        await this.health.checkDatabase();
        return { status: 'ok', version: this.config.version, commit: this.config.commit, builtAt: this.config.builtAt };
    }
}
