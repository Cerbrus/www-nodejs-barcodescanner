import { RecipeIngredient } from '@barcodescanner/shared';

import { CatalogItem } from '../../models';

export interface IngredientRow {
    ingredient: RecipeIngredient;
    item?: CatalogItem;
    fallback: string;
}

export function ingredientRows(
    ingredients: ReadonlyArray<RecipeIngredient>,
    itemById: (id: number) => CatalogItem | undefined,
    unknownName: (id: number) => string
): Array<IngredientRow> {
    return ingredients.map((ingredient) => {
        const item = itemById(ingredient.catalogItemId);
        const described = [item?.name ?? unknownName(ingredient.catalogItemId), ingredient.note]
            .filter((part) => part)
            .join(', ');

        return {
            ingredient,
            item,
            fallback: ingredient.quantity > 1 ? `${described} ×${ingredient.quantity}` : described
        };
    });
}
