import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

import { MAX_EMOJI_LENGTH } from '@barcodescanner/shared';

const MAX_ICON_LENGTH = 80;

export class CatalogItemFieldsDto {
    @IsOptional()
    @IsString()
    @MaxLength(MAX_ICON_LENGTH)
    public icon?: string;

    @IsOptional()
    @IsString()
    @MaxLength(MAX_EMOJI_LENGTH)
    public emoji?: string;

    @IsOptional()
    @IsBoolean()
    public stocked?: boolean;
}
