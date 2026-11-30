import { Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Relation, Unique } from 'typeorm';

import { ListState } from '@barcodescanner/shared';

import { CatalogItemEntity } from './catalog-item.entity';

@Entity('list_entry')
@Unique('uq_list_entry_variant', ['catalogItemId', 'note'])
export class ListEntryEntity {
    @PrimaryColumn({ type: 'varchar' })
    public id: string;

    @Column({ type: 'integer' })
    public catalogItemId: number;

    @ManyToOne(() => CatalogItemEntity, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'catalog_item_id', foreignKeyConstraintName: 'fk_list_entry_catalog_item' })
    public catalogItem?: Relation<CatalogItemEntity>;

    @Column({ type: 'varchar' })
    public state: ListState;

    @Column({ type: 'integer', default: 0 })
    public quantity: number;

    @Column({ type: 'text', default: '' })
    public note: string;

    @Column({ type: 'datetime' })
    public updatedAt: Date;
}
