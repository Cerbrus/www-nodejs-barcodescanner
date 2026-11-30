import { Injectable, Logger } from '@nestjs/common';

import { NameProposal, ProductSuggestion } from '@barcodescanner/shared';

import { BarcodeEntity, CatalogItemEntity } from '../../data/entities';
import { proposeFromShops } from '../rules/naming';
import { NAMING_SCHEMA, NamingChoices, namingPrompt, readNaming } from '../rules/naming-ai';
import { BarcodeService } from './barcode.service';
import { CatalogService } from './catalog.service';
import { GeminiService } from './gemini.service';

export interface BarcodeWithProposal extends BarcodeEntity {
    proposal?: NameProposal;
    proposing: boolean;
}

const ASK_AGAIN_AFTER_MILLISECONDS = 5 * 60 * 1000;

const described = ({ catalogItemId, name, note }: NameProposal): string =>
    `${catalogItemId ? '' : 'new '}"${note ? `${name}, ${note}` : name}"`;

@Injectable()
export class NamingService {
    private readonly logger = new Logger(NamingService.name);
    private readonly asking = new Set<string>();
    private readonly askedAt = new Map<string, number>();

    constructor(
        private readonly barcodes: BarcodeService,
        private readonly catalog: CatalogService,
        private readonly gemini: GeminiService
    ) {}

    public async getWithProposal(code: string): Promise<BarcodeWithProposal> {
        const barcode = await this.barcodes.get(code);
        if (barcode.catalogItemId) {
            return { ...barcode, proposal: undefined, proposing: false };
        }

        const products = (await this.catalog.getItems()).filter(({ draft }) => !draft);
        const proposal =
            this.storedProposal(barcode.proposal, products) ??
            (barcode.suggestions?.length ? proposeFromShops(barcode.suggestions, products) : undefined);

        return { ...barcode, proposal, proposing: this.asking.has(code) };
    }

    public async askModel(code: string, shops: Array<ProductSuggestion>): Promise<NameProposal | undefined> {
        const askedRecently = Date.now() - (this.askedAt.get(code) ?? 0) < ASK_AGAIN_AFTER_MILLISECONDS;
        if (!this.gemini.enabled || this.asking.has(code) || askedRecently) {
            return undefined;
        }

        this.asking.add(code);
        this.askedAt.set(code, Date.now());
        const proposal = await this.modelProposal(code, shops);
        this.asking.delete(code);
        try {
            await this.barcodes.storeProposal(code, proposal);
        } catch (error) {
            this.logger.warn(`Storing the AI proposal for ${code} failed: ${error}`);
        }

        return proposal;
    }

    private async modelProposal(code: string, shops: Array<ProductSuggestion>): Promise<NameProposal | undefined> {
        try {
            const choices = await this.choices();
            const { value } = await this.gemini.ask({
                input: namingPrompt(shops, choices),
                schema: NAMING_SCHEMA,
                readLinks: false
            });
            const proposal = readNaming(value, choices);
            this.logger.log(
                `AI proposal for ${code}: ${proposal ? described(proposal) : 'none that holds up, the rules propose'}`
            );

            return proposal;
        } catch (error) {
            this.logger.warn(`AI proposal for ${code} failed, the rules propose: ${error}`);

            return undefined;
        }
    }

    private async choices(): Promise<NamingChoices> {
        return {
            products: (await this.catalog.getItems())
                .filter(({ draft }) => !draft)
                .map(({ id, name, sectionId }) => ({ id, name, sectionId })),
            sections: (await this.catalog.getSections()).map(({ id, name }) => ({ id, name })),
            icons: await this.catalog.getIconNames()
        };
    }

    private storedProposal(
        stored: NameProposal | null | undefined,
        products: Array<CatalogItemEntity>
    ): NameProposal | undefined {
        if (!stored?.catalogItemId) {
            return stored ?? undefined;
        }
        const product = products.find(({ id }) => id === stored.catalogItemId);

        return product && { ...stored, name: product.name };
    }
}
