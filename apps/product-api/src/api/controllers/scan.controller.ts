import { Body, Controller, DefaultValuePipe, Get, ParseIntPipe, Post, Query } from '@nestjs/common';

import { RECIPE_CODE_PATTERN, ScanOutcome } from '@barcodescanner/shared';

import { BarcodeNamingService } from '../../core/services/barcode-naming.service';
import { RecipeAdditionService } from '../../core/services/recipe-addition.service';
import { ScanService } from '../../core/services/scan.service';
import { ScanEntity } from '../../data/entities';
import { ScanDto } from '../dto/scan.dto';
import { Agent } from '../guards/agent.decorator';
import { CalledBy } from '../guards/caller.decorator';
import { OwnerOnly } from '../guards/owner.decorator';
import { Caller } from '../http';

const MAX_HISTORY = 500;

@Controller({ path: 'scans', version: '1' })
export class ScanController {
    constructor(
        private readonly scans: ScanService,
        private readonly barcodes: BarcodeNamingService,
        private readonly recipes: RecipeAdditionService
    ) {}

    @Agent()
    @Post()
    public register(@Body() scan: ScanDto, @CalledBy() caller: Caller): Promise<ScanOutcome> {
        const scannedAt = caller === 'agent' && scan.scannedAt ? new Date(scan.scannedAt) : undefined;
        if (RECIPE_CODE_PATTERN.test(scan.code)) {
            return this.recipes.scanRecipe(scan.code, caller === 'agent' ? 'handheld' : 'phone', scannedAt);
        }

        return caller === 'agent'
            ? this.barcodes.scan(scan.code, 'handheld', { scannedAt })
            : this.barcodes.scan(scan.code, 'phone', { collecting: scan.collecting });
    }

    @Post('undo')
    public async undo(): Promise<{ undone: ScanEntity | null }> {
        return { undone: (await this.scans.undo()) ?? null };
    }

    @OwnerOnly()
    @Get()
    public history(@Query('limit', new DefaultValuePipe(50), ParseIntPipe) limit: number): Promise<Array<ScanEntity>> {
        return this.scans.history(Math.min(Math.max(limit, 1), MAX_HISTORY));
    }
}
