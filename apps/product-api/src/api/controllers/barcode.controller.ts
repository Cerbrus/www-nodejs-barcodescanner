import { Body, Controller, Delete, Get, HttpCode, Param, ParseBoolPipe, Post, Put, Query } from '@nestjs/common';

import { BarcodeNamingService } from '../../core/services/barcode-naming.service';
import { BarcodeService } from '../../core/services/barcode.service';
import { BarcodeWithProposal, NamingService } from '../../core/services/naming.service';
import { BarcodeEntity } from '../../data/entities';
import { BarcodeMappingDto } from '../dto/barcode-mapping.dto';
import { ParseBarcodePipe } from '../pipes/parse-barcode.pipe';

@Controller({ path: 'barcodes', version: '1' })
export class BarcodeController {
    constructor(
        private readonly barcodes: BarcodeService,
        private readonly naming: NamingService,
        private readonly barcodeNaming: BarcodeNamingService
    ) {}

    @Get()
    public getBarcodes(
        @Query('unmapped', new ParseBoolPipe({ optional: true })) unmapped?: boolean
    ): Promise<Array<BarcodeEntity>> {
        return this.barcodes.getAll(unmapped ?? false);
    }

    @Get(':code')
    public getBarcode(@Param('code', ParseBarcodePipe) code: string): Promise<BarcodeWithProposal> {
        return this.naming.getWithProposal(code);
    }

    @Put(':code')
    public mapBarcode(
        @Param('code', ParseBarcodePipe) code: string,
        @Body() mapping: BarcodeMappingDto
    ): Promise<BarcodeEntity> {
        return this.barcodeNaming.nameBarcode(code, mapping.catalogItemId, mapping.note, mapping.addToList);
    }

    @Delete(':code')
    @HttpCode(204)
    public unmapBarcode(@Param('code', ParseBarcodePipe) code: string): Promise<void> {
        return this.barcodes.unlink(code);
    }

    @Post(':code/lookup')
    @HttpCode(200)
    public repeatLookup(@Param('code', ParseBarcodePipe) code: string): Promise<BarcodeWithProposal> {
        return this.barcodeNaming.repeatLookup(code);
    }

    @Post(':code/discard')
    @HttpCode(204)
    public discardBarcode(@Param('code', ParseBarcodePipe) code: string): Promise<void> {
        return this.barcodeNaming.discardBarcode(code);
    }
}
