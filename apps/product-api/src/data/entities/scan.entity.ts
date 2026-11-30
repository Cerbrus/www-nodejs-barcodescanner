import { Column, Entity, Index, OneToMany, PrimaryGeneratedColumn, Relation } from 'typeorm';

import { ListState, ScanResult, ScanSource } from '@barcodescanner/shared';

import { ScanChangeEntity } from './scan-change.entity';

@Entity('scan')
@Index('idx_scan_code', ['code'])
@Index('idx_scan_created_at', ['createdAt'])
export class ScanEntity {
    @PrimaryGeneratedColumn()
    public id: number;

    @Column({ type: 'varchar' })
    public code: string;

    @Column({ type: 'varchar' })
    public source: ScanSource;

    @Column({ type: 'varchar' })
    public result: ScanResult;

    @Column({ type: 'datetime' })
    public createdAt: Date;

    @Column({ type: 'datetime', nullable: true })
    public undoneAt?: Date | null;

    @Column({ type: 'datetime', nullable: true })
    public sentAt?: Date | null;

    @Column({ type: 'integer', nullable: true })
    public catalogItemId?: number | null;

    @Column({ type: 'text', nullable: true })
    public note?: string | null;

    @Column({ type: 'varchar', nullable: true })
    public previousState?: ListState | null;

    @Column({ type: 'integer', nullable: true })
    public previousQuantity?: number | null;

    @Column({ type: 'boolean', default: false })
    public collecting: boolean;

    @Column({ type: 'text', nullable: true })
    public title?: string | null;

    @OneToMany(() => ScanChangeEntity, (change) => change.scan)
    public changes?: Relation<Array<ScanChangeEntity>>;
}
