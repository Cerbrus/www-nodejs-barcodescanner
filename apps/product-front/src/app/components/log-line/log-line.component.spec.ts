import { ComponentFixture, TestBed } from '@angular/core/testing';

import { texts } from '../../../testing/fakes';
import { LogLineComponent } from './log-line.component';

describe('LogLineComponent', () => {
    let fixture: ComponentFixture<LogLineComponent>;
    let page: HTMLElement;
    const show = (inputs: Record<string, unknown>): void => {
        for (const [name, value] of Object.entries(inputs)) {
            fixture.componentRef.setInput(name, value);
        }
        fixture.detectChanges();
    };

    beforeEach(() => {
        TestBed.configureTestingModule({ imports: [LogLineComponent] });
        fixture = TestBed.createComponent(LogLineComponent);
        page = fixture.nativeElement as HTMLElement;
    });

    it('shows the time, the source and the message, marked by its level', () => {
        show({ message: 'scanner gone', level: 'warning', source: 'agent', time: '2026-12-05T21:30:05Z' });

        expect(page.classList).toContain('line');
        expect(page.classList).toContain('warning');
        expect(page.querySelector('.source.agent')?.textContent?.trim()).toBe('agent');
        expect(page.querySelector('.time')?.textContent).toMatch(/\d{2}:\d{2}:\d{2}/);
        expect(texts(page, '.message')).toEqual(['scanner gone']);
    });

    it('shows only the message when it has no time or source', () => {
        show({ message: 'log.empty', level: 'debug' });

        expect(page.querySelector('.time, .source')).toBeNull();
        expect(page.classList).toContain('debug');
    });
});
