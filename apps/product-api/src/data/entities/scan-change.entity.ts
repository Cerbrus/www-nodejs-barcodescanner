import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Relation } from 'typeorm';

import { ListState } from '@barcodescanner/shared';

import { ScanEntity } from './scan.entity';

@Entity('scan_change')
@Index('idx_scan_change_scan', ['scanId'])
export class ScanChangeEntity {
    @PrimaryGeneratedColumn()
    public id: number;

    @Column({ type: 'integer' })
    public scanId: number;

    @ManyToOne(() => ScanEntity, (scan) => scan.changes, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'scan_id', foreignKeyConstraintName: 'fk_scan_change_scan' })
    public scan?: Relation<ScanEntity>;

    @Column({ type: 'integer' })
    public catalogItemId: number;

    @Column({ type: 'text', default: '' })
    public note: string;

    @Column({ type: 'integer' })
    public quantity: number;

    @Column({ type: 'varchar', nullable: true })
    public previousState?: ListState | null;

    @Column({ type: 'integer', nullable: true })
    public previousQuantity?: number | null;
}
