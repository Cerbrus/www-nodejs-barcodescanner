import {
    Column,
    Entity,
    Index,
    JoinColumn,
    ManyToOne,
    OneToMany,
    PrimaryGeneratedColumn,
    Relation,
    Unique
} from 'typeorm';

import { BarcodeEntity } from './barcode.entity';
import { SectionEntity } from './section.entity';

@Entity('catalog_item')
@Unique('uq_catalog_item_name', ['name'])
@Index('uq_catalog_item_name_key', ['nameKey'], { unique: true })
export class CatalogItemEntity {
    @PrimaryGeneratedColumn()
    public id: number;

    @Column({ type: 'varchar' })
    public name: string;

    @Column({ type: 'varchar', default: '' })
    public nameKey: string;

    @Column({ type: 'varchar' })
    public sectionId: string;

    @ManyToOne(() => SectionEntity)
    @JoinColumn({ name: 'section_id', foreignKeyConstraintName: 'fk_catalog_item_section' })
    public section?: Relation<SectionEntity>;

    @Column({ type: 'text', nullable: true })
    public icon?: string;

    @Column({ type: 'text', nullable: true })
    public emoji?: string;

    @Column({ type: 'boolean', default: false })
    public custom: boolean;

    @Column({ type: 'boolean', default: false })
    public draft: boolean;

    @Column({ type: 'boolean', default: false })
    public stocked: boolean;

    @OneToMany(() => BarcodeEntity, (barcode) => barcode.catalogItem)
    public barcodes?: Relation<Array<BarcodeEntity>>;
}
