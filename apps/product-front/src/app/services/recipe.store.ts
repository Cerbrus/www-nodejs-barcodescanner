import { Injectable, inject, signal } from '@angular/core';
import { Observable, catchError, debounceTime, forkJoin, map, of, switchMap, tap } from 'rxjs';

import { RecipeOffer } from '@barcodescanner/shared';

import { Recipe, RecipeInput } from '../models';
import { ApiService } from './api.service';
import { EventsService } from './events.service';
import { updateSnapshot } from './snapshot';

const REFRESH_DELAY_MILLISECONDS = 150;

@Injectable({ providedIn: 'root' })
export class RecipeStore {
    public readonly recipes = signal<Array<Recipe>>([]);
    public readonly offers = signal<Array<RecipeOffer>>([]);

    private readonly api = inject(ApiService);

    constructor() {
        inject(EventsService)
            .on('recipe')
            .pipe(
                debounceTime(REFRESH_DELAY_MILLISECONDS),
                switchMap(() => this.refresh())
            )
            .subscribe();
    }

    public recipeById(id: number): Recipe | undefined {
        return this.recipes().find((recipe) => recipe.id === id);
    }

    public load(): Observable<void> {
        return forkJoin([this.api.getRecipes(), this.api.getRecipeOffers()]).pipe(
            tap(([recipes, offers]) => this.restore(recipes, offers)),
            map(() => undefined)
        );
    }

    public restore(recipes: Array<Recipe>, offers: Array<RecipeOffer>): void {
        this.recipes.set(recipes);
        this.offers.set(offers);
    }

    public save(id: number | undefined, input: RecipeInput): Observable<Recipe> {
        const saved = id === undefined ? this.api.createRecipe(input) : this.api.updateRecipe(id, input);

        return saved.pipe(switchMap((recipe) => this.refresh().pipe(map(() => recipe))));
    }

    public changePicture(id: number, picture: Blob | null): Observable<void> {
        const changed = picture
            ? this.api.setRecipePicture(id, picture).pipe(map(() => undefined))
            : this.api.removeRecipePicture(id);

        return changed.pipe(switchMap(() => this.refresh()));
    }

    public delete(id: number): Observable<void> {
        return this.api.deleteRecipe(id).pipe(switchMap(() => this.refresh()));
    }

    public saveOffer(id: number): Observable<Recipe> {
        return this.api.saveRecipeOffer(id).pipe(switchMap((recipe) => this.refresh().pipe(map(() => recipe))));
    }

    public dropOffer(id: number): Observable<void> {
        return this.api.dropRecipeOffer(id).pipe(switchMap(() => this.refresh()));
    }

    private refresh(): Observable<void> {
        return this.load().pipe(
            tap(() => updateSnapshot({ recipes: this.recipes(), recipeOffers: this.offers() })),
            catchError(() => of(undefined))
        );
    }
}
