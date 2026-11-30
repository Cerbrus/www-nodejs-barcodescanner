import { CdkDrag, CdkDragDrop, CdkDropList, moveItemInArray } from '@angular/cdk/drag-drop';
import { ChangeDetectionStrategy, Component, OnInit, computed, inject, input, output, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { FormsModule } from '@angular/forms';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { map, merge, of, switchMap, tap } from 'rxjs';

import {
    MAX_INGREDIENT_NOTE_LENGTH,
    MAX_INGREDIENT_QUANTITY,
    MAX_INGREDIENT_TEXT_LENGTH,
    MAX_RECIPE_DESCRIPTION_LENGTH,
    MAX_RECIPE_INGREDIENTS,
    MAX_RECIPE_NAME_LENGTH,
    MAX_RECIPE_SOURCE_URL_LENGTH,
    RECIPE_CATEGORIES,
    RECIPE_SOURCE_URL,
    RecipeCategory,
    RecipeIngredient,
    recipeCategoryOf
} from '@barcodescanner/shared';

import { ConfirmComponent } from '../../components/confirm/confirm.component';
import { IconComponent } from '../../components/icon/icon.component';
import { ItemAutocompleteComponent } from '../../components/item-autocomplete/item-autocomplete.component';
import { ItemIconComponent } from '../../components/item-icon/item-icon.component';
import { NewItemSheetComponent } from '../../components/new-item-sheet/new-item-sheet.component';
import { CatalogItem, Recipe } from '../../models';
import { ApiService } from '../../services/api.service';
import { RecipeStore } from '../../services/recipe.store';
import { ShoppingStore } from '../../services/shopping.store';
import { ToastService } from '../../services/toast.service';
import { ingredientRows } from './ingredient-rows';
import { RecipePictureComponent } from './recipe-picture.component';

const CHARACTERS_ON_A_LINE = 36;
const FEWEST_DESCRIPTION_ROWS = 4;
const MOST_DESCRIPTION_ROWS = 24;

const written = ({ catalogItemId, quantity, note, text }: RecipeIngredient): RecipeIngredient => ({
    catalogItemId,
    quantity,
    note,
    text: text?.trim() ?? ''
});

@Component({
    selector: 'app-recipe-editor',
    standalone: true,
    imports: [
        CdkDrag,
        CdkDropList,
        FormsModule,
        TranslatePipe,
        ConfirmComponent,
        ItemAutocompleteComponent,
        ItemIconComponent,
        NewItemSheetComponent,
        RecipePictureComponent,
        IconComponent
    ],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './recipe-editor.component.html',
    styleUrl: './recipe-editor.component.scss',
    host: { class: 'block' }
})
export class RecipeEditorComponent implements OnInit {
    public readonly recipe = input<Recipe>();

    public readonly cancelled = output<void>();
    public readonly saved = output<Recipe>();
    public readonly deleted = output<void>();

    protected readonly limits = {
        name: MAX_RECIPE_NAME_LENGTH,
        description: MAX_RECIPE_DESCRIPTION_LENGTH,
        note: MAX_INGREDIENT_NOTE_LENGTH,
        text: MAX_INGREDIENT_TEXT_LENGTH,
        quantity: MAX_INGREDIENT_QUANTITY,
        ingredients: MAX_RECIPE_INGREDIENTS,
        sourceUrl: MAX_RECIPE_SOURCE_URL_LENGTH
    };

    protected readonly dragDelay = { touch: 250, mouse: 0 };
    protected readonly categories = RECIPE_CATEGORIES;
    protected readonly confirmingDelete = signal(false);
    protected readonly name = signal('');
    protected readonly description = signal('');
    protected readonly category = signal<RecipeCategory | ''>('');
    protected readonly sourceUrl = signal('');
    protected readonly ingredients = signal<Array<RecipeIngredient>>([]);
    protected readonly search = signal('');
    protected readonly creatingName = signal<string | undefined>(undefined);
    protected readonly pictureChange = signal<Blob | null | undefined>(undefined);
    protected readonly currentPicture = computed(() => {
        const recipe = this.recipe();

        return recipe ? this.api.recipePictureUrl(recipe, 'small') : undefined;
    });

    protected readonly descriptionRows = computed(() => {
        const lines = this.description()
            .split('\n')
            .reduce((total, line) => total + Math.max(1, Math.ceil(line.length / CHARACTERS_ON_A_LINE)), 0);

        return Math.min(MOST_DESCRIPTION_ROWS, Math.max(FEWEST_DESCRIPTION_ROWS, lines + 1));
    });

    protected readonly rows = computed(() => {
        this.language();

        return ingredientRows(
            this.ingredients(),
            (id) => this.store.itemById(id),
            (id) => this.translate.instant('recipe.unknownProduct', { id })
        );
    });

    protected readonly canSave = computed(() => {
        const recipe = this.recipe();
        const changed =
            !recipe ||
            this.name().trim() !== recipe.name ||
            this.description().trim() !== recipe.description ||
            this.category() !== recipeCategoryOf(recipe.category) ||
            this.sourceUrl().trim() !== (recipe.sourceUrl ?? '') ||
            JSON.stringify(this.ingredients().map(written)) !== JSON.stringify(recipe.ingredients.map(written)) ||
            this.pictureChange() !== undefined;

        return (
            this.name().trim().length > 0 &&
            this.category() !== '' &&
            RECIPE_SOURCE_URL.test(this.sourceUrl().trim()) &&
            changed
        );
    });

    private readonly api = inject(ApiService);
    private readonly store = inject(ShoppingStore);
    private readonly recipes = inject(RecipeStore);
    private readonly toasts = inject(ToastService);
    private readonly translate = inject(TranslateService);
    private readonly language = toSignal(merge(this.translate.onLangChange, this.translate.onTranslationChange));

    public ngOnInit(): void {
        const recipe = this.recipe();
        this.name.set(recipe?.name ?? '');
        this.description.set(recipe?.description ?? '');
        this.category.set(recipe ? recipeCategoryOf(recipe.category) : '');
        this.sourceUrl.set(recipe?.sourceUrl ?? '');
        this.ingredients.set(recipe?.ingredients.map(written) ?? []);
    }

    protected save(): void {
        const category = this.category();
        const picture = this.pictureChange();
        if (!category) {
            return;
        }

        this.recipes
            .save(this.recipe()?.id, {
                name: this.name().trim(),
                description: this.description().trim(),
                category,
                sourceUrl: this.sourceUrl().trim(),
                ingredients: this.ingredients().map(written)
            })
            .pipe(
                switchMap((saved) =>
                    picture === undefined
                        ? of(saved)
                        : this.recipes.changePicture(saved.id, picture).pipe(map(() => saved))
                ),
                tap((saved) => {
                    this.toasts.show({ kind: 'ok', text: this.translate.instant('recipe.saved') });
                    this.saved.emit(saved);
                })
            )
            .subscribe();
    }

    protected delete(): void {
        const recipe = this.recipe();
        if (recipe) {
            this.recipes
                .delete(recipe.id)
                .pipe(tap(() => this.deleted.emit()))
                .subscribe();
        }
    }

    protected addIngredient(item: CatalogItem): void {
        this.search.set('');
        this.creatingName.set(undefined);
        const index = this.ingredients().findIndex((row) => row.catalogItemId === item.id && !row.note);
        if (index < 0) {
            this.ingredients.update((rows) => [...rows, { catalogItemId: item.id, quantity: 1, note: '', text: '' }]);
        } else {
            this.changeQuantity(index, 1);
        }
    }

    protected changeQuantity(index: number, delta: number): void {
        this.change(index, (row) => ({
            ...row,
            quantity: Math.min(MAX_INGREDIENT_QUANTITY, Math.max(1, row.quantity + delta))
        }));
    }

    protected setNote(index: number, note: string): void {
        this.change(index, (row) => ({ ...row, note: note.trim() }));
    }

    protected setText(index: number, text: string): void {
        this.change(index, (row) => ({ ...row, text }));
    }

    protected moveIngredient({ previousIndex, currentIndex }: CdkDragDrop<unknown>): void {
        this.ingredients.update((rows) => {
            const moved = [...rows];
            moveItemInArray(moved, previousIndex, currentIndex);

            return moved;
        });
    }

    protected removeIngredient(index: number): void {
        this.ingredients.update((rows) => rows.filter((_, position) => position !== index));
    }

    private change(index: number, change: (row: RecipeIngredient) => RecipeIngredient): void {
        this.ingredients.update((rows) => rows.map((row, position) => (position === index ? change(row) : row)));
    }
}
