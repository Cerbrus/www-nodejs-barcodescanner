import { Injectable } from '@nestjs/common';
import { PushSubscription, RequestOptions, sendNotification } from 'web-push';

@Injectable()
export class WebPushService {
    public async send(subscription: PushSubscription, payload: string, options: RequestOptions): Promise<void> {
        await sendNotification(subscription, payload, options);
    }
}
