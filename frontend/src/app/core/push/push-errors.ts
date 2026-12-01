import { PushControlState } from '../models/push.model';
import { isHttpStatus } from '../api-failure';

const BAD_REQUEST_STATUS = 400;

export function stateAfterTurnOnFailure(error: unknown): PushControlState {
  return isHttpStatus(error, BAD_REQUEST_STATUS) ? 'pushServiceRejected' : 'turnOnFailed';
}
