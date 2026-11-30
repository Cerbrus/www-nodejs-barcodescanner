import { IsNotEmpty, IsString, MaxLength } from 'class-validator';

import { RemarkIssueDto } from './remark-issue.dto';

export class RemarkIssueSendDto extends RemarkIssueDto {
    @IsString()
    @IsNotEmpty()
    @MaxLength(100)
    public revision: string;
}
