import { RecipeContent, cleanIngredients, writeRecipeCode } from '@barcodescanner/shared';

export const recipeCode = ({ name, ingredients }: RecipeContent): string =>
    writeRecipeCode({ name: name.trim(), ingredients: cleanIngredients(ingredients) });
