import { Column, Entity, Index, JoinColumn, ManyToOne, PrimaryGeneratedColumn, Relation, Unique } from 'typeorm';

import { CatalogItemEntity } from './catalog-item.entity';
import { RecipeEntity } from './recipe.entity';

@Entity('recipe_ingredient')
@Unique('uq_recipe_ingredient_variant', ['recipeId', 'catalogItemId', 'note'])
@Index('idx_recipe_ingredient_catalog_item', ['catalogItemId'])
export class RecipeIngredientEntity {
    @PrimaryGeneratedColumn()
    public id: number;

    @Column({ type: 'integer' })
    public recipeId: number;

    @ManyToOne(() => RecipeEntity, (recipe) => recipe.ingredients, { onDelete: 'CASCADE' })
    @JoinColumn({ name: 'recipe_id', foreignKeyConstraintName: 'fk_recipe_ingredient_recipe' })
    public recipe?: Relation<RecipeEntity>;

    @Column({ type: 'integer' })
    public catalogItemId: number;

    @ManyToOne(() => CatalogItemEntity, { onDelete: 'RESTRICT' })
    @JoinColumn({ name: 'catalog_item_id', foreignKeyConstraintName: 'fk_recipe_ingredient_catalog_item' })
    public catalogItem?: Relation<CatalogItemEntity>;

    @Column({ type: 'integer', default: 1 })
    public quantity: number;

    @Column({ type: 'text', default: '' })
    public note: string;

    @Column({ type: 'text', default: '' })
    public text: string;

    @Column({ type: 'integer' })
    public position: number;
}
