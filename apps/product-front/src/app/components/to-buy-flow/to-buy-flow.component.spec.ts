import { ComponentFixture, TestBed } from '@angular/core/testing';
import { of } from 'rxjs';

import { FakeStore, click, entry, fakeStore, item, texts } from '../../../testing/fakes';
import { TranslateTesting } from '../../../testing/translate';
import { ListEntry } from '../../models';
import { ApiService } from '../../services/api.service';
import { ShoppingStore } from '../../services/shopping.store';
import { ToBuyFlowComponent } from './to-buy-flow.component';

const milk = item(1, 'Melk');
const bread = item(2, 'Brood', 'brood-gebak');
const cola = item(3, 'Cola', 'dranken');

describe('ToBuyFlowComponent', () => {
    let fixture: ComponentFixture<ToBuyFlowComponent>;
    let flow: HTMLElement;
    let store: FakeStore;

    const open = (showDetails = false): void => {
        fixture = TestBed.createComponent(ToBuyFlowComponent);
        fixture.componentRef.setInput('showDetails', showDetails);
        flow = fixture.nativeElement as HTMLElement;
        fixture.detectChanges();
    };

    beforeEach(() => {
        store = fakeStore(
            [milk, bread, cola],
            [entry(milk, 'to_buy', 2, 'halfvol'), entry(bread, 'to_buy'), entry(cola, 'recent')]
        );
        TestBed.configureTestingModule({
            imports: [ToBuyFlowComponent, TranslateTesting],
            providers: [
                { provide: ShoppingStore, useValue: store },
                { provide: ApiService, useValue: { iconsUrl: '/icons', getIcons: () => of([]) } }
            ]
        });
    });

    it('shows what to buy by section, with quantity and note, and leaves recent products out', () => {
        open();

        expect(texts(flow, 'button.tile .name')).toEqual(['Brood', 'Melk']);
        expect(texts(flow, '.flow-label')).toEqual(['🍞 Brood', '🥛 Zuivel']);
        expect(texts(flow, 'button.tile .quantity, button.tile .note')).toEqual(['2', 'halfvol']);
        expect(flow.querySelector('button.details')).toBeNull();
    });

    it('says so when there is nothing to buy', () => {
        store.entries.set([entry(cola, 'recent')]);
        open();

        expect(texts(flow, '.empty')).toEqual(['list.empty']);
    });

    it('checks a product off with a tap', () => {
        open();
        click(flow, 'button.tile', 1);

        expect(store.checkOff).toHaveBeenCalledWith(store.entries()[0]);
    });

    it('offers the details of a product when asked to', () => {
        const opened: Array<ListEntry> = [];
        open(true);
        fixture.componentInstance.details.subscribe((row) => opened.push(row));
        click(flow, 'button.details', 0);

        expect(opened).toEqual([store.entries()[1]]);
    });
});
