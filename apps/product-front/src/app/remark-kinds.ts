import { REMARK_KINDS, RemarkKind } from '@barcodescanner/shared';

import { Segment } from './components/segments/segments.component';
import { IconName } from './icon-names';

export const REMARK_KIND_ICONS: Record<RemarkKind, IconName> = {
    bug: 'bug_report',
    wish: 'lightbulb',
    note: 'sticky_note_2'
};

export const REMARK_KIND_SEGMENTS: ReadonlyArray<Segment<RemarkKind>> = REMARK_KINDS.map((kind) => ({
    value: kind,
    label: `remark.kind.${kind}`,
    icon: REMARK_KIND_ICONS[kind]
}));
