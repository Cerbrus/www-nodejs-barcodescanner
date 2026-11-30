import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable, Subject, filter, interval, map, merge } from 'rxjs';

export type AppEventType =
    'scan' | 'list' | 'barcode' | 'catalog' | 'log' | 'feedback' | 'feedback_settings' | 'agent' | 'remark' | 'recipe';

const HEARTBEAT_MILLISECONDS = 25000;
const OWNER_EVENTS: Array<string> = ['log', 'agent', 'feedback', 'feedback_settings'];

@Injectable()
export class EventsService {
    private readonly events$ = new Subject<MessageEvent>();

    public emit(type: AppEventType, data: object): void {
        this.events$.next({ type, data });
    }

    public stream(owner = true): Observable<MessageEvent> {
        const heartbeat$ = interval(HEARTBEAT_MILLISECONDS).pipe(map((): MessageEvent => ({ type: 'ping', data: {} })));
        const events$ = owner
            ? this.events$
            : this.events$.pipe(filter(({ type }) => !OWNER_EVENTS.includes(String(type))));

        return merge(events$, heartbeat$);
    }
}
