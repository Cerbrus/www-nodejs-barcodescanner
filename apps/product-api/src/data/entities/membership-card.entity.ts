import { Column, Entity, Index, PrimaryGeneratedColumn } from 'typeorm';

import { CardFormat, CardShop } from '@barcodescanner/shared';

@Entity('membership_card')
@Index('idx_membership_card_account', ['account'])
export class MembershipCardEntity {
    @PrimaryGeneratedColumn()
    public id: number;

    @Column({ type: 'varchar' })
    public account: string;

    @Column({ type: 'varchar' })
    public shop: CardShop;

    @Column({ type: 'varchar' })
    public name: string;

    @Column({ type: 'varchar' })
    public format: CardFormat;

    @Column({ type: 'text' })
    public code: string;

    @Column({ type: 'text', default: '' })
    public details: string;

    @Column({ type: 'boolean', default: false })
    public favourite: boolean;

    @Column({ type: 'datetime' })
    public createdAt: Date;
}
