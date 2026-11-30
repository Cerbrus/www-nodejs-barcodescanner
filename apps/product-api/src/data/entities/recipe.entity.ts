import { Column, Entity, OneToMany, PrimaryGeneratedColumn, Relation, Unique } from 'typeorm';

import { RecipeCategory } from '@barcodescanner/shared';

import { RecipeIngredientEntity } from './recipe-ingredient.entity';

@Entity('recipe')
@Unique('uq_recipe_name', ['name'])
export class RecipeEntity {
    @PrimaryGeneratedColumn()
    public id: number;

    @Column({ type: 'varchar' })
    public name: string;

    @Column({ type: 'text', default: '' })
    public description: string;

    @Column({ type: 'varchar', default: 'other' })
    public category: RecipeCategory;

    @Column({ type: 'varchar', default: '' })
    public sourceUrl: string;

    @Column({ type: 'varchar', default: '' })
    public picture: string;

    @Column({ type: 'varchar', default: '' })
    public pictureSource: string;

    @Column({ type: 'datetime' })
    public createdAt: Date;

    @Column({ type: 'datetime' })
    public updatedAt: Date;

    @OneToMany(() => RecipeIngredientEntity, (ingredient) => ingredient.recipe)
    public ingredients?: Relation<Array<RecipeIngredientEntity>>;
}
