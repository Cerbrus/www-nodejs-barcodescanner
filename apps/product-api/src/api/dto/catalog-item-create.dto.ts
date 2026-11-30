import { IsNotEmpty, IsString, Matches, MaxLength } from 'class-validator';

import { MAX_PRODUCT_NAME_LENGTH } from '@barcodescanner/shared';

import { CatalogItemFieldsDto } from './catalog-item-fields.dto';

export class CatalogItemCreateDto extends CatalogItemFieldsDto {
    @IsString()
    @Matches(/\S/)
    @MaxLength(MAX_PRODUCT_NAME_LENGTH)
    public name: string;

    @IsString()
    @IsNotEmpty()
    public sectionId: string;
}
