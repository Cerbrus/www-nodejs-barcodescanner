import { IsIn, IsInt, IsOptional, IsString, MaxLength, Min } from 'class-validator';

import { ListState, MAX_NOTE_LENGTH } from '@barcodescanner/shared';

export class ListEntryChangeDto {
    @IsOptional()
    @IsInt()
    public catalogItemId?: number;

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
