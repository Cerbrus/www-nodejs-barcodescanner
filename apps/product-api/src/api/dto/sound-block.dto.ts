import { IsIn, IsInt, IsOptional } from 'class-validator';

import { BLOCK_KINDS, BlockKind } from '@barcodescanner/shared';

export class SoundBlockDto {
    @IsIn(BLOCK_KINDS)
    public kind: BlockKind;

    @IsInt()
    public ms: number;

    @IsOptional()
    @IsInt()
    public rate?: number;

    @IsOptional()
    @IsInt()
    public hz?: number;

    @IsOptional()
    @IsInt()
    public toHz?: number;
}
