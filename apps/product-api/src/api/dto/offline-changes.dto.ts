import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, ValidateNested } from 'class-validator';

import { OfflineChangeDto } from './offline-change.dto';

const MAX_CHANGES = 200;

export class OfflineChangesDto {
    @IsArray()
    @ArrayMaxSize(MAX_CHANGES)
    @ValidateNested({ each: true })
    @Type(() => OfflineChangeDto)
    public changes: Array<OfflineChangeDto>;
}
