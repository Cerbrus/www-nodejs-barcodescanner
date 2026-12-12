import { Module } from '@nestjs/common';

import { DataModule } from '../data/data.module';
import { AHConnector } from './connectors/ah.connector';
import { OpenFoodFactsConnector } from './connectors/off.connector';
import { AgentStatusService } from './services/agent-status.service';
import { BarcodeNamingService } from './services/barcode-naming.service';
import { BarcodeSearchService } from './services/barcode-search.service';
import { BarcodeService } from './services/barcode.service';
import { CatalogService } from './services/catalog.service';
import { ConnectorService } from './services/connector.service';
import { ContentPolicyService } from './services/content-policy.service';
import { EventsService } from './services/events.service';
import { FeedbackService } from './services/feedback.service';
import { GeminiService } from './services/gemini.service';
import { GitHubService } from './services/github.service';
import { GoogleLoginService } from './services/google-login.service';
import { HealthService } from './services/health.service';
import { ListService } from './services/list.service';
import { LogService } from './services/log.service';
import { MembershipCardService } from './services/membership-card.service';
import { NamingService } from './services/naming.service';
import { PushService } from './services/push.service';
import { RecipeAdditionService } from './services/recipe-addition.service';
import { RecipeImportService } from './services/recipe-import.service';
import { RecipePageService } from './services/recipe-page.service';
import { RecipePictureService } from './services/recipe-picture.service';
import { RecipeService } from './services/recipe.service';
import { RemarkService } from './services/remark.service';
import { ScanService } from './services/scan.service';
import { SeedService } from './services/seed.service';
import { SessionService } from './services/session.service';
import { WebPushService } from './services/web-push.service';

const services = [
    AgentStatusService,
    BarcodeNamingService,
    BarcodeSearchService,
    BarcodeService,
    CatalogService,
    ConnectorService,
    ContentPolicyService,
    EventsService,
    FeedbackService,
    GeminiService,
    GitHubService,
    GoogleLoginService,
    HealthService,
    ListService,
    LogService,
    MembershipCardService,
    NamingService,
    PushService,
    RecipeAdditionService,
    RecipeImportService,
    RecipePageService,
    RecipePictureService,
    RecipeService,
    RemarkService,
    ScanService,
    SeedService,
    SessionService,
    WebPushService
];

@Module({
    imports: [DataModule],
    providers: [AHConnector, OpenFoodFactsConnector, ...services],
    exports: services
})
export class CoreModule {}
