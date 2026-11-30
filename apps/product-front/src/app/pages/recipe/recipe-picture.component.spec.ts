import { Component, signal } from '@angular/core';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { of, throwError } from 'rxjs';

import { click, type } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { PictureCutComponent } from '../../components/picture-cut/picture-cut.component';
import { ApiService } from '../../services/api.service';
import { RecipePictureComponent } from './recipe-picture.component';

@Component({
    standalone: true,
    imports: [RecipePictureComponent],
    template: '<app-recipe-picture [current]="current()" [(picture)]="picture" />'
})
class HostComponent {
    public readonly current = signal<string | undefined>('/recipes/7/picture?size=small&v=1');
    public readonly picture = signal<Blob | null | undefined>(undefined);
}

describe('RecipePictureComponent', () => {
    let fixture: ComponentFixture<HostComponent>;
    let host: HostComponent;
    let page: HTMLElement;
    const fetchPicture = vi.fn();
    const addresses = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
    const preview = (): string | null | undefined => page.querySelector('img.picture-preview')?.getAttribute('src');
    const cut = (): PictureCutComponent | undefined =>
        fixture.debugElement.query(By.directive(PictureCutComponent))?.componentInstance as PictureCutComponent;

    beforeEach(async () => {
        URL.createObjectURL = vi.fn(() => 'blob:new');
        URL.revokeObjectURL = vi.fn();
        HTMLDialogElement.prototype.showModal ??= vi.fn();
        fetchPicture.mockReset();
        TestBed.configureTestingModule({
            imports: [HostComponent, TranslateTesting],
            providers: [{ provide: ApiService, useValue: { fetchPicture } }]
        });
        fixture = TestBed.createComponent(HostComponent);
        host = fixture.componentInstance;
        page = fixture.nativeElement as HTMLElement;
        await fixture.whenStable();
    });

    afterEach(() => {
        URL.createObjectURL = addresses.create;
        URL.revokeObjectURL = addresses.revoke;
    });

    it('shows the saved picture, and a chosen one through the cut in its place', async () => {
        expect(preview()).toBe('/recipes/7/picture?size=small&v=1');
        expect(cut()).toBeUndefined();

        const file = new File(['jpeg'], 'soep.jpg', { type: 'image/jpeg' });
        const field = page.querySelector('#recipe-picture') as HTMLInputElement;
        Object.defineProperty(field, 'files', { value: [file] });
        field.dispatchEvent(new Event('change'));
        await fixture.whenStable();
        expect(cut()?.picture()).toBe(file);

        const made = new Blob(['cut']);
        cut()?.finished.emit(made);
        await fixture.whenStable();

        expect(host.picture()).toBe(made);
        expect(preview()).toBe('blob:new');
        expect(cut()).toBeUndefined();
    });

    it('removes the saved picture, but a new one only back to nothing', async () => {
        click(page, 'button[aria-label="recipe.pictureRemove"]');
        await fixture.whenStable();
        expect(host.picture()).toBeNull();
        expect(preview()).toBeUndefined();

        host.current.set(undefined);
        host.picture.set(new Blob(['new']));
        await fixture.whenStable();
        click(page, 'button[aria-label="recipe.pictureRemove"]');
        await fixture.whenStable();

        expect(host.picture()).toBeUndefined();
        expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:new');
    });

    it('fetches a picture by its address for the cut, and keeps the address when that fails', async () => {
        const fetched = new Blob(['web']);
        fetchPicture.mockReturnValueOnce(throwError(() => new Error('no'))).mockReturnValueOnce(of(fetched));
        const link = (): HTMLInputElement => page.querySelector('#recipe-picture-link') as HTMLInputElement;
        const fetch = (): HTMLButtonElement =>
            page.querySelector('button[aria-label="recipe.pictureFetch"]') as HTMLButtonElement;

        expect(fetch().disabled).toBe(true);
        type(page, '#recipe-picture-link', 'https://food.example/soep.jpg');
        await fixture.whenStable();
        fetch().click();
        await fixture.whenStable();

        expect(fetchPicture).toHaveBeenCalledWith('https://food.example/soep.jpg');
        expect(link().value).toBe('https://food.example/soep.jpg');
        expect(cut()).toBeUndefined();

        fetch().click();
        await fixture.whenStable();

        expect(link().value).toBe('');
        expect(cut()?.picture()).toBe(fetched);
    });
});
