import { TestBed } from '@angular/core/testing';
import { Observable, Subject, filter, of, throwError } from 'rxjs';

import { RecipeOffer } from '@barcodescanner/shared';

import { Recipe, RecipeInput } from '../models';
import { ApiService } from './api.service';
import { EventsService } from './events.service';
import { RecipeStore } from './recipe.store';
import { Snapshot, loadSnapshot, saveSnapshot } from './snapshot';

const offer: RecipeOffer = {
    id: 3,
    name: 'Soep',
    createdAt: '2026-11-23T16:00:00.000Z',
    products: 2,
    unknown: [],
    nameTaken: false
};
const pancakes: Recipe = {
    id: 7,
    name: 'Pannenkoeken',
    description: '',
    category: 'dinner',
    ingredients: [{ catalogItemId: 1, quantity: 2, note: '' }]
};
const input: RecipeInput = { name: 'Vla', description: '', category: 'dessert', sourceUrl: '', ingredients: [] };
const snapshot: Snapshot = { savedAt: '2026-11-30T08:00:00.000Z', sections: [], items: [], entries: [], inbox: [] };

describe('RecipeStore', () => {
    let events$: Subject<string>;
    let store: RecipeStore;
    const api = {
        getRecipes: vi.fn(),
        getRecipeOffers: vi.fn(),
        createRecipe: vi.fn(),
        updateRecipe: vi.fn(),
        deleteRecipe: vi.fn(),
        setRecipePicture: vi.fn(),
        removeRecipePicture: vi.fn(),
        saveRecipeOffer: vi.fn(),
        dropRecipeOffer: vi.fn()
    };

    beforeEach(() => {
        vi.useFakeTimers();
        vi.clearAllMocks();
        localStorage.clear();
        events$ = new Subject<string>();
        api.getRecipes.mockReturnValue(of([pancakes]));
        api.getRecipeOffers.mockReturnValue(of([offer]));
        TestBed.configureTestingModule({
            providers: [
                { provide: ApiService, useValue: api },
                {
                    provide: EventsService,
                    useValue: {
                        on: (...types: Array<string>): Observable<string> =>
                            events$.pipe(filter((type) => types.includes(type)))
                    }
                }
            ]
        });
        store = TestBed.inject(RecipeStore);
    });

    afterEach(() => vi.useRealTimers());

    it('loads the recipes and the offers, finds a recipe by its id, and takes them back from a snapshot', () => {
        store.load().subscribe();

        expect(store.recipes()).toEqual([pancakes]);
        expect(store.offers()).toEqual([offer]);
        expect(store.recipeById(7)?.name).toBe('Pannenkoeken');
        expect(store.recipeById(8)).toBeUndefined();

        store.restore([], []);
        expect([store.recipes(), store.offers()]).toEqual([[], []]);
    });

    it('reloads shortly after a recipe event and writes the recipes into the snapshot that is there', () => {
        saveSnapshot(snapshot);

        events$.next('recipe');
        events$.next('recipe');
        vi.advanceTimersByTime(200);

        expect(api.getRecipes).toHaveBeenCalledTimes(1);
        expect(loadSnapshot()).toEqual({ ...snapshot, recipes: [pancakes], recipeOffers: [offer] });
    });

    it('finishes a change and leaves the recipes as they were when the reload after it fails', () => {
        store.restore([pancakes], []);
        api.deleteRecipe.mockReturnValue(of(undefined));
        api.getRecipes.mockReturnValue(throwError(() => new Error('away')));
        const done = vi.fn();

        store.delete(7).subscribe(done);

        expect(done).toHaveBeenCalledTimes(1);
        expect(store.recipes()).toEqual([pancakes]);
    });

    it('makes a new recipe or changes an existing one, and deletes one, reloading after each', () => {
        api.createRecipe.mockReturnValue(of({ ...input, id: 8 }));
        api.updateRecipe.mockReturnValue(of({ ...input, id: 7 }));
        api.deleteRecipe.mockReturnValue(of(undefined));
        const saved: Array<number> = [];

        store.save(undefined, input).subscribe((recipe) => saved.push(recipe.id));
        store.save(7, input).subscribe((recipe) => saved.push(recipe.id));
        store.delete(7).subscribe();

        expect(saved).toEqual([8, 7]);
        expect(api.createRecipe).toHaveBeenCalledWith(input);
        expect(api.updateRecipe).toHaveBeenCalledWith(7, input);
        expect(api.deleteRecipe).toHaveBeenCalledWith(7);
        expect(api.getRecipes).toHaveBeenCalledTimes(3);
    });

    it('sends a new picture or removes the old one', () => {
        const picture = new Blob(['jpeg']);
        api.setRecipePicture.mockReturnValue(of({ picture: 'abc' }));
        api.removeRecipePicture.mockReturnValue(of(undefined));

        store.changePicture(7, picture).subscribe();
        store.changePicture(7, null).subscribe();

        expect(api.setRecipePicture).toHaveBeenCalledWith(7, picture);
        expect(api.removeRecipePicture).toHaveBeenCalledWith(7);
        expect(api.getRecipes).toHaveBeenCalledTimes(2);
    });

    it('keeps an offered recipe or drops it', () => {
        api.saveRecipeOffer.mockReturnValue(of({ ...pancakes, id: 9 }));
        api.dropRecipeOffer.mockReturnValue(of(undefined));
        api.getRecipeOffers.mockReturnValue(of([]));
        const saved: Array<number> = [];

        store.saveOffer(3).subscribe((recipe) => saved.push(recipe.id));
        store.dropOffer(4).subscribe();

        expect(saved).toEqual([9]);
        expect(api.saveRecipeOffer).toHaveBeenCalledWith(3);
        expect(api.dropRecipeOffer).toHaveBeenCalledWith(4);
        expect(store.offers()).toEqual([]);
    });
});
