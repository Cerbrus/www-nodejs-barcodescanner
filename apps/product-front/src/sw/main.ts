import { WorkerScope, startServiceWorker } from './service-worker';

startServiceWorker(self as unknown as WorkerScope);
