import { IsIn } from 'class-validator';

import { REMARK_STATES, RemarkState } from '../../core/rules/remarks';

export class RemarkStateDto {
    @IsIn(REMARK_STATES)
    public state: RemarkState;
}
