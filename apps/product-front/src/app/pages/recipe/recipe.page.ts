import {
    ChangeDetectionStrategy,
    Component,
    booleanAttribute,
    computed,
    effect,
    inject,
    input,
    numberAttribute,
    signal,
    untracked
} from '@angular/core';
import { Router } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';

import { BackLinkComponent } from '../../components/back-link/back-link.component';
import { Recipe } from '../../models';
import { RecipeStore } from '../../services/recipe.store';
import { ShoppingStore } from '../../services/shopping.store';
import { RecipeEditorComponent } from './recipe-editor.component';
import { RecipeViewComponent } from './recipe-view.component';

@Component({
    selector: 'app-recipe-page',
    standalone: true,
    imports: [TranslatePipe, BackLinkComponent, RecipeEditorComponent, RecipeViewComponent],
    changeDetection: ChangeDetectionStrategy.OnPush,
    templateUrl: './recipe.page.html'
})
export class RecipePage {
    public readonly id = input(undefined, {
        transform: (value: unknown) => (value === undefined ? undefined : numberAttribute(value))
    });

    public readonly edit = input(false, { transform: booleanAttribute });

    protected readonly store = inject(ShoppingStore);
    protected readonly editing = signal(false);
    protected readonly recipe = computed(() => {
        const id = this.id();

        return id === undefined ? undefined : this.recipes.recipeById(id);
    });

    private readonly recipes = inject(RecipeStore);
    private readonly router = inject(Router);
    private openedForEdit = false;

    constructor() {
        effect(() => {
            if (this.id() === undefined) {
                untracked(() => this.editing.set(true));
            }
        });
        effect(() => {
            if (this.edit() && this.recipe() && !this.openedForEdit) {
                this.openedForEdit = true;
                untracked(() => this.editing.set(true));
            }
        });
    }

    protected cancel(): void {
        if (this.id() === undefined) {
            this.leave();
        } else {
            this.editing.set(false);
        }
    }

    protected saved(recipe: Recipe): void {
        this.editing.set(false);
        if (this.id() === undefined) {
            void this.router.navigate(['/recipes', recipe.id], { replaceUrl: true });
        }
    }

    protected leave(): void {
        void this.router.navigate(['/recipes']);
    }
}
