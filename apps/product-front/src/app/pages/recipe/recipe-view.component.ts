import {
    ChangeDetectionStrategy,
    Component,
    computed,
    inject,
    input,
    linkedSignal,
    output,
    signal
} from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { merge } from 'rxjs';

import { RECIPE_SOURCE_URL, RecipeIngredient, recipeCategoryOf } from '@barcodescanner/shared';

import { IconComponent } from '../../components/icon/icon.component';
import { MarkdownComponent } from '../../components/markdown/markdown.component';
import { RecipeCodeComponent } from '../../components/recipe-code/recipe-code.component';
import { RecipeSheetComponent } from '../../components/recipe-sheet/recipe-sheet.component';
import { Recipe } from '../../models';
import { RECIPE_CATEGORY_ICONS } from '../../recipe-categories';
import { ApiService } from '../../services/api.service';
import { RecipePrintService } from '../../services/recipe-print.service';
import { ShoppingStore } from '../../services/shopping.store';
import { ingredientRows } from './ingredient-rows';

@Component({
    selector: 'app-recipe-view',
    standalone: true,
    imports: [TranslatePipe, IconComponent, MarkdownComponent, RecipeCodeComponent, RecipeSheetComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './recipe-view.component.html',
    styleUrl: './recipe-view.component.scss',
    host: { class: 'block' }
})
export class RecipeViewComponent {
    public readonly recipe = input.required<Recipe>();

    public readonly edit = output<void>();

    protected readonly printing = inject(RecipePrintService);
    protected readonly categoryIcons = RECIPE_CATEGORY_ICONS;
    protected readonly adding = signal(false);
    protected readonly category = computed(() => recipeCategoryOf(this.recipe().category));
    protected readonly pictureFailed = linkedSignal({ source: () => this.recipe().picture, computation: () => false });
    protected readonly picture = computed(() =>
        this.pictureFailed() ? undefined : this.api.recipePictureUrl(this.recipe(), 'large')
    );

    protected readonly source = computed(() => {
        const url = this.recipe().sourceUrl;

        return url && RECIPE_SOURCE_URL.test(url)
            ? { url, host: URL.canParse(url) ? new URL(url).hostname : url }
            : undefined;
    });

    protected readonly holdsDraft = computed(() => this.store.holdsDraft(this.recipe()));
    protected readonly rows = computed(() => {
        this.language();

        return ingredientRows(
            this.recipe().ingredients,
            (id) => this.store.itemById(id),
            (id) => this.translate.instant('recipe.unknownProduct', { id })
        );
    });

    private readonly api = inject(ApiService);
    private readonly store = inject(ShoppingStore);
    private readonly translate = inject(TranslateService);
    private readonly language = toSignal(merge(this.translate.onLangChange, this.translate.onTranslationChange));

    protected putOnList(ingredients: Array<RecipeIngredient>): void {
        this.adding.set(false);
        this.store
            .putRecipeOnList({
                name: this.recipe().name,
                ingredients: ingredients.map(({ catalogItemId, quantity, note }) => ({ catalogItemId, quantity, note }))
            })
            .subscribe();
    }
}
