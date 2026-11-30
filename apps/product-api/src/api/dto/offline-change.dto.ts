import { IsISO8601, IsIn, IsInt, IsOptional, IsString, Matches, MaxLength, Min, ValidateIf } from 'class-validator';

import { ListState, MAX_NOTE_LENGTH } from '@barcodescanner/shared';

export const ENTRY_ID = /^[0-9a-f-]{8,64}$/i;

export class OfflineChangeDto {
    @IsOptional()
    @Matches(ENTRY_ID)
    public id?: string;

    @ValidateIf((change: OfflineChangeDto) => change.id === undefined || change.catalogItemId !== undefined)
    @IsInt()
    public catalogItemId?: number;

    @IsISO8601()
    public changedAt: string;

    @IsOptional()
    @IsIn(['to_buy', 'recent'])
    public state?: ListState;

    @IsOptional()
    @IsInt()
    @Min(1)
    public quantity?: number;

    @IsOptional()
    @IsString()
    @MaxLength(MAX_NOTE_LENGTH)
    public note?: string;
}
