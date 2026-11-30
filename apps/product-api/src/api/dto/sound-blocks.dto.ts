import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';

import { MAX_BLOCKS } from '../../core/rules/sounds';
import { SoundBlockDto } from './sound-block.dto';

export class SoundBlocksDto {
    @IsArray()
    @ArrayMaxSize(MAX_BLOCKS)
    @ValidateNested({ each: true })
    @Type(() => SoundBlockDto)
    public blocks: Array<SoundBlockDto>;
}
