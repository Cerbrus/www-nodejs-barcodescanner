import { IsBoolean, IsOptional } from 'class-validator';

export class RemarkIssueDto {
    @IsOptional()
    @IsBoolean()
    public includeDevice?: boolean;

    @IsOptional()
    @IsBoolean()
    public includeAccount?: boolean;

    @IsOptional()
    @IsBoolean()
    public investigate?: boolean;
}
