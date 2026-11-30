import { IsIn, IsNotEmpty, IsOptional, IsString, MaxLength } from 'class-validator';

import { MAX_REMARK_TEXT_LENGTH, REMARK_KINDS, RemarkKind } from '@barcodescanner/shared';

export class RemarkTextDto {
    @IsOptional()
    @IsIn(REMARK_KINDS)
    public kind?: RemarkKind;

    @IsString()
    @IsNotEmpty()
    @MaxLength(MAX_REMARK_TEXT_LENGTH)
    public text: string;
}
