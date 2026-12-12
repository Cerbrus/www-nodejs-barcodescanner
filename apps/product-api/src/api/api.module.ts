import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';

import { CoreModule } from '../core/core.module';
import { AgentController } from './controllers/agent.controller';
import { AuthController } from './controllers/auth.controller';
import { BarcodeCandidateController } from './controllers/barcode-candidate.controller';
import { BarcodeController } from './controllers/barcode.controller';
import { CatalogController } from './controllers/catalog.controller';
import { ContentPolicyController } from './controllers/content-policy.controller';
import { EventController } from './controllers/event.controller';
import { FeedbackController } from './controllers/feedback.controller';
import { HealthController } from './controllers/health.controller';
import { IconController } from './controllers/icon.controller';
import { ListController } from './controllers/list.controller';
import { LogController } from './controllers/log.controller';
import { MembershipCardController } from './controllers/membership-card.controller';
import { PushController } from './controllers/push.controller';
import { RecipeController } from './controllers/recipe.controller';
import { RemarkController } from './controllers/remark.controller';
import { ScanController } from './controllers/scan.controller';
import { SectionController } from './controllers/section.controller';
import { AuthGuard } from './guards/auth.guard';

@Module({
    imports: [CoreModule],
    controllers: [
        AgentController,
        AuthController,
        BarcodeCandidateController,
        BarcodeController,
        CatalogController,
        ContentPolicyController,
        EventController,
        FeedbackController,
        HealthController,
        IconController,
        ListController,
        LogController,
        MembershipCardController,
        PushController,
        RecipeController,
        RemarkController,
        ScanController,
        SectionController
    ],
    providers: [AuthGuard, { provide: APP_GUARD, useExisting: AuthGuard }]
})
export class ApiModule {}
