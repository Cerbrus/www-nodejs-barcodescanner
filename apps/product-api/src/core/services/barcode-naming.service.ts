import { ConflictException, Injectable, Logger } from '@nestjs/common';

import { ProductSuggestion, ScanOutcome, ScanSource, cleanNote } from '@barcodescanner/shared';

import { BarcodeEntity } from '../../data/entities';
import { TransactionRunner } from '../../data/transaction.runner';
import { BarcodeService } from './barcode.service';
import { CatalogService } from './catalog.service';
import { ConnectorService } from './connector.service';
import { EventsService } from './events.service';
import { BarcodeWithProposal, NamingService } from './naming.service';
import { PushService } from './push.service';
import { ScanOptions, ScanService } from './scan.service';

@Injectable()
export class BarcodeNamingService {
    private readonly logger = new Logger(BarcodeNamingService.name);

    constructor(
        private readonly transactions: TransactionRunner,
        private readonly scans: ScanService,
        private readonly barcodes: BarcodeService,
        private readonly catalog: CatalogService,
        private readonly connectors: ConnectorService,
        private readonly naming: NamingService,
        private readonly push: PushService,
        private readonly events: EventsService
    ) {}

    public async scan(code: string, source: ScanSource, options: ScanOptions = {}): Promise<ScanOutcome> {
        const outcome = await this.scans.register(code, source, options);
        if (outcome.result === 'needs_name') {
            void this.followUpUnknown(code, source);
        }

        return outcome;
    }

    public async nameBarcode(code: string, catalogItemId: number, note = '', addToList = true): Promise<BarcodeEntity> {
        if ((await this.catalog.getItem(catalogItemId)).draft) {
            throw new ConflictException(`Catalog item ${catalogItemId} is a draft and cannot get a barcode`);
        }
        const variant = cleanNote(note);
        const applied = await this.transactions.run(async (manager) => {
            await this.barcodes.link(code, catalogItemId, variant, manager);

            return addToList
                ? this.scans.applyPending(code, catalogItemId, variant, manager)
                : this.scans.dropPending(code, manager);
        });

        this.logger.log(
            `barcode ${code} linked to item ${catalogItemId}, ${applied} waiting scan(s) ${addToList ? 'applied' : 'dropped'}`
        );
        this.events.emit('barcode', { code, catalogItemId });

        const barcode = await this.barcodes.get(code);
        if (barcode.suggestions || barcode.lookupFailed) {
            return barcode;
        }
        await this.fetchSuggestions(code);

        return this.barcodes.get(code);
    }

    public async discardBarcode(code: string): Promise<void> {
        const barcode = await this.barcodes.get(code);
        await this.transactions.run(async (manager) => {
            await this.scans.dropPending(code, manager);
            if (!barcode.catalogItemId) {
                await this.barcodes.remove(code, manager);
            }
        });

        this.logger.log(`scan ${code}: waiting scans discarded`);
        this.events.emit('barcode', { code, discarded: true });
    }

    public async repeatLookup(code: string): Promise<BarcodeWithProposal> {
        const barcode = await this.barcodes.get(code);
        const suggestions = await this.fetchSuggestions(code, barcode.suggestions);
        if (!barcode.catalogItemId) {
            await this.naming.askModel(code, suggestions ?? []);
        }

        return this.naming.getWithProposal(code);
    }

    private async followUpUnknown(code: string, source: ScanSource): Promise<void> {
        try {
            const known = (await this.barcodes.get(code)).suggestions;
            const suggestions = known ?? (await this.fetchSuggestions(code));
            if (!known) {
                await this.naming.askModel(code, suggestions ?? []);
            }
            if (source === 'handheld') {
                await this.push.notifyUnknownBarcode(code, (await this.proposedName(code)) ?? suggestions?.[0]?.title);
            }
        } catch (error) {
            this.logger.warn(`Following up unknown barcode ${code} failed: ${error}`);
        }
    }

    private async proposedName(code: string): Promise<string | undefined> {
        try {
            const { proposal } = await this.naming.getWithProposal(code);

            return proposal && (proposal.note ? `${proposal.name}, ${proposal.note}` : proposal.name);
        } catch (error) {
            this.logger.warn(`Proposing a name for ${code} failed: ${error}`);

            return undefined;
        }
    }

    private async fetchSuggestions(
        code: string,
        keep: Array<ProductSuggestion> = []
    ): Promise<Array<ProductSuggestion> | undefined> {
        try {
            const { suggestions, failed } = await this.connectors.lookupAll(code);
            const kept = keep.filter((known) => failed.includes(known.connectorId));
            const all = [...kept, ...suggestions];
            const found = suggestions.map((s) => `${s.connectorId} "${s.title}"`).join(', ') || 'no result';
            this.logger.log(`lookup ${code}: ${found}${failed.length ? `; no answer from ${failed.join(', ')}` : ''}`);
            await this.barcodes.storeLookup(code, all, failed);

            return all;
        } catch (error) {
            this.logger.warn(`Storing suggestions for ${code} failed: ${error}`);

            return undefined;
        }
    }
}
