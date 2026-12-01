export type PushControlState =
  | 'hidden'
  | 'unsupported'
  | 'off'
  | 'turningOn'
  | 'on'
  | 'turningOff'
  | 'denied'
  | 'turnOnFailed'
  | 'pushServiceRejected'
  | 'turnOffFailed';

export interface PushPublicKeyResponse {
  publicKey: string;
}

export interface PushSubscriptionRequest {
  endpoint: string;
  keys: {
    p256dh: string;
    auth: string;
  };
}
