import { IsBoolean, IsISO8601, IsOptional, IsString, Matches } from 'class-validator';

import { BARCODE_PATTERN, RECIPE_CODE_PATTERN } from '@barcodescanner/shared';

const SCANNED_CODE = new RegExp(`${BARCODE_PATTERN.source}|${RECIPE_CODE_PATTERN.source}`);

export class ScanDto {
    @IsString()
    @Matches(SCANNED_CODE)
    public code: string;

    @IsOptional()
    @IsISO8601()
    public scannedAt?: string;

    @IsOptional()
    @IsBoolean()
    public collecting?: boolean;
}
