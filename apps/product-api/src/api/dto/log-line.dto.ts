import { IsIn, IsString, MaxLength } from 'class-validator';

import { LogLevel } from '@barcodescanner/shared';

export class LogLineDto {
    @IsIn(['debug', 'info', 'warning', 'error'])
    public level: LogLevel;

    @IsString()
    @MaxLength(500)
    public message: string;
}
