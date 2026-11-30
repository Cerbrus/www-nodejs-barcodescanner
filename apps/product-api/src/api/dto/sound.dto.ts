import { IsBoolean, IsOptional, IsString, MaxLength } from 'class-validator';

import { MAX_SOUND_NAME_LENGTH } from '@barcodescanner/shared';

import { SoundBlocksDto } from './sound-blocks.dto';

export class SoundDto extends SoundBlocksDto {
    @IsOptional()
    @IsString()
    @MaxLength(MAX_SOUND_NAME_LENGTH)
    public name?: string;

    @IsOptional()
    @IsBoolean()
    public tune?: boolean;
}
