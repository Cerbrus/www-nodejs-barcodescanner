import { Injectable } from '@nestjs/common';

import { ProductSuggestion } from '@barcodescanner/shared';

import { ProductConnector } from './connector.model';

const AUTH_URL = 'https://api.ah.nl/mobile-auth/v1/auth/token/anonymous';
const PRODUCT_URL = 'https://api.ah.nl/mobile-services/product/search/v1/gtin';
const TIMEOUT_MILLISECONDS = 5000;
const TOKEN_MARGIN_MILLISECONDS = 60000;
const HEADERS = {
    'x-application': 'AHWEBSHOP',
    'user-agent': 'Appie/8.8.2 Model/phone Android/7.0-API24',
    'content-type': 'application/json; charset=UTF-8'
};

interface AHProduct {
    title?: string;
    brand?: string;
    mainCategory?: string;
    images?: Array<{ url: string }>;
}

interface AccessTokenResponse {
    access_token: string;
    expires_in: number;
}

@Injectable()
export class AHConnector implements ProductConnector {
    public readonly id = 'ah';

    private token?: { value: string; expiresAt: number };
    private tokenRequest?: Promise<string>;

    public async lookup(code: string): Promise<ProductSuggestion | undefined> {
        const first = await this.fetchProduct(code);
        const response = first.status === 401 ? await this.fetchWithNewToken(code) : first;

        if (response.status === 404) {
            return undefined;
        }
        if (!response.ok) {
            throw new Error(`Albert Heijn answered ${response.status}`);
        }

        const product = (await response.json()) as AHProduct;
        if (!product?.title) {
            return undefined;
        }

        return {
            connectorId: this.id,
            title: product.title,
            brand: product.brand,
            category: product.mainCategory,
            imageUrl: product.images?.[0]?.url
        };
    }

    private async fetchProduct(code: string): Promise<Response> {
        return fetch(`${PRODUCT_URL}/${encodeURIComponent(code)}`, {
            headers: { ...HEADERS, authorization: `Bearer ${await this.getToken()}` },
            signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS)
        });
    }

    private fetchWithNewToken(code: string): Promise<Response> {
        this.token = undefined;

        return this.fetchProduct(code);
    }

    private async getToken(): Promise<string> {
        if (this.token && this.token.expiresAt > Date.now()) {
            return this.token.value;
        }

        this.tokenRequest ??= this.requestToken().finally(() => (this.tokenRequest = undefined));

        return this.tokenRequest;
    }

    private async requestToken(): Promise<string> {
        const response = await fetch(AUTH_URL, {
            method: 'POST',
            headers: HEADERS,
            body: JSON.stringify({ clientId: 'appie' }),
            signal: AbortSignal.timeout(TIMEOUT_MILLISECONDS)
        });
        if (!response.ok) {
            throw new Error(`Albert Heijn token request answered ${response.status}`);
        }

        const token = (await response.json()) as AccessTokenResponse;
        this.token = {
            value: token.access_token,
            expiresAt: Date.now() + token.expires_in * 1000 - TOKEN_MARGIN_MILLISECONDS
        };

        return this.token.value;
    }
}
