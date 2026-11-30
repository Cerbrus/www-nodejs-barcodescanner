import { Type } from 'class-transformer';
import { IsDate, IsIn, IsNotEmpty, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';

import { MAX_REMARK_TEXT_LENGTH, REMARK_KINDS, RemarkKind } from '@barcodescanner/shared';

export class RemarkCreateDto {
    @IsIn(REMARK_KINDS)
    public kind: RemarkKind;

    @IsString()
    @IsNotEmpty()
    @MaxLength(MAX_REMARK_TEXT_LENGTH)
    public text: string;

    @IsOptional()
    @IsString()
    @MaxLength(200)
    public page?: string;

    @IsOptional()
    @IsObject()
    public target?: Record<string, unknown>;

    @IsOptional()
    @IsObject()
    public context?: Record<string, unknown>;

    @IsOptional()
    @Type(() => Date)
    @IsDate()
    public writtenAt?: Date;
}
