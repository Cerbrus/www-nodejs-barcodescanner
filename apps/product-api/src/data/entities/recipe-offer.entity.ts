import { Column, Entity, PrimaryGeneratedColumn, Unique } from 'typeorm';

@Entity('recipe_offer')
@Unique('uq_recipe_offer_code', ['code'])
export class RecipeOfferEntity {
    @PrimaryGeneratedColumn()
    public id: number;

    @Column({ type: 'text' })
    public code: string;

    @Column({ type: 'varchar' })
    public name: string;

    @Column({ type: 'datetime' })
    public createdAt: Date;
}
