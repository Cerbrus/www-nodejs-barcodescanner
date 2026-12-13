import { IsBoolean, IsIn, IsOptional, IsString, MaxLength } from 'class-validator';

import {
    CARD_FORMATS,
    CARD_SHOPS,
    CardFormat,
    CardShop,
    MAX_CARD_CODE_LENGTH,
    MAX_CARD_DETAILS_LENGTH,
    MAX_CARD_NAME_LENGTH
} from '@barcodescanner/shared';

export class MembershipCardDto {
    @IsIn(CARD_SHOPS)
    public shop: CardShop;

    @IsOptional()
    @IsString()
    @MaxLength(MAX_CARD_NAME_LENGTH)
    public name?: string;

    @IsIn(CARD_FORMATS)
    public format: CardFormat;

    @IsString()
    @MaxLength(MAX_CARD_CODE_LENGTH)
    public code: string;

    @IsOptional()
    @IsString()
    @MaxLength(MAX_CARD_DETAILS_LENGTH)
    public details?: string;

    @IsOptional()
    @IsBoolean()
    public favourite?: boolean;
}
