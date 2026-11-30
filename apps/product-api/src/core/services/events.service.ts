import { Injectable, MessageEvent } from '@nestjs/common';
import { Observable, Subject, filter, interval, map, merge } from 'rxjs';

import { AppEventType, AppEvents } from '@barcodescanner/shared';

const HEARTBEAT_MILLISECONDS = 25000;
const OWNER_EVENTS: Array<string> = ['log', 'agent', 'feedback', 'feedback_settings'] satisfies Array<AppEventType>;

@Injectable()
export class EventsService {
    private readonly events$ = new Subject<MessageEvent>();

    public emit<K extends AppEventType>(type: K, data: AppEvents[K]): void {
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
