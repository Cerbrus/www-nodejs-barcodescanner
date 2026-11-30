import { IsString, MaxLength } from 'class-validator';

export class PushEndpointDto {
    @IsString()
    @MaxLength(1000)
    public endpoint: string;
}
