import { IsBoolean, IsInt, IsOptional, IsString, MaxLength } from 'class-validator';

import { MAX_NOTE_LENGTH } from '@barcodescanner/shared';

export class BarcodeMappingDto {
    @IsInt()
    public catalogItemId: number;

    @IsOptional()
    @IsString()
    @MaxLength(MAX_NOTE_LENGTH)
    public note?: string;

    @IsOptional()
    @IsBoolean()
    public addToList?: boolean;
}
