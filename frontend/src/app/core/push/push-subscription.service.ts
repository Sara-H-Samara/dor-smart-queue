import { HttpClient } from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { firstValueFrom, timeout } from 'rxjs';

import { environment } from '../../../environments/environment';
import {
  PushControlState,
  PushPublicKeyResponse,
  PushSubscriptionRequest,
} from '../models/push.model';
import { AuthService } from '../services/auth.service';
import { base64UrlToBytes, bytesToBase64Url } from './base64url-to-bytes';
import { stateAfterTurnOnFailure } from './push-errors';
import { PushSavedDayStorage } from './push-saved-day-storage';
import { isPushSupported } from './push-support';

const PUSH_WORKER_PATH = '/push-worker.js';
const PUSH_WORKER_SCOPE = '/';
const SIGN_OUT_REMOVE_WAIT_MILLISECONDS = 3000;

@Injectable({ providedIn: 'root' })
export class PushSubscriptionService {
  private readonly http = inject(HttpClient);
  private readonly authService = inject(AuthService);
  private readonly pushSavedDayStorage = inject(PushSavedDayStorage);
  private readonly pushUrl = `${environment.apiUrl}/api/push`;
  private publicKey: string | null = null;

  async loadState(): Promise<PushControlState> {
    if (!isPushSupported()) {
      return 'unsupported';
    }
    try {
      const response = await firstValueFrom(
        this.http.get<PushPublicKeyResponse>(`${this.pushUrl}/public-key`),
      );
      this.publicKey = response.publicKey;
    } catch {
      return 'hidden';
    }
    if (Notification.permission === 'denied') {
      return 'denied';
    }
    const subscription = await this.findBrowserSubscription();
    const accountHash = await this.currentAccountHash();
    if (
      subscription === null ||
      accountHash === null ||
      !this.hasCurrentServerKey(subscription) ||
      !this.pushSavedDayStorage.wasSavedBy(accountHash)
    ) {
      return 'off';
    }
    if (!this.pushSavedDayStorage.isSavedTodayBy(accountHash)) {
      await this.saveOnServer(subscription).catch(() => undefined);
    }
    return 'on';
  }

  async turnOn(): Promise<PushControlState> {
    const permission = await Notification.requestPermission();
    if (permission === 'denied') {
      return 'denied';
    }
    if (permission !== 'granted') {
      return 'off';
    }
    if (this.publicKey === null) {
      return 'turnOnFailed';
    }
    let subscription: PushSubscription;
    try {
      subscription = await this.subscribeBrowser(this.publicKey);
    } catch {
      return 'turnOnFailed';
    }
    try {
      await this.saveOnServer(subscription);
    } catch (error: unknown) {
      await this.unsubscribeQuietly(subscription);
      return stateAfterTurnOnFailure(error);
    }
    return 'on';
  }

  async turnOff(): Promise<PushControlState> {
    const subscription = await this.findBrowserSubscription();
    if (subscription !== null) {
      try {
        await firstValueFrom(this.removeOnServer(subscription));
      } catch {
        return 'turnOffFailed';
      }
      await this.unsubscribeQuietly(subscription);
    }
    this.pushSavedDayStorage.clear();
    return 'off';
  }

  async stopForSignOut(): Promise<void> {
    const subscription = await this.findBrowserSubscription();
    if (subscription !== null) {
      await firstValueFrom(
        this.removeOnServer(subscription).pipe(timeout(SIGN_OUT_REMOVE_WAIT_MILLISECONDS)),
      ).catch(() => undefined);
      await this.unsubscribeQuietly(subscription);
    }
    this.pushSavedDayStorage.clear();
  }

  async forgetDeviceAfterSessionExpiry(): Promise<void> {
    const subscription = await this.findBrowserSubscription();
    if (subscription !== null) {
      await this.unsubscribeQuietly(subscription);
    }
    this.pushSavedDayStorage.clear();
  }

  private async subscribeBrowser(publicKey: string): Promise<PushSubscription> {
    await navigator.serviceWorker.register(PUSH_WORKER_PATH, {
      scope: PUSH_WORKER_SCOPE,
      updateViaCache: 'none',
    });
    const registration = await navigator.serviceWorker.ready;
    const existingSubscription = await registration.pushManager.getSubscription();
    if (existingSubscription !== null && !this.hasCurrentServerKey(existingSubscription)) {
      await this.unsubscribeQuietly(existingSubscription);
    }
    const subscribeOptions: PushSubscriptionOptionsInit = {
      userVisibleOnly: true,
      applicationServerKey: base64UrlToBytes(publicKey),
    };
    try {
      return await registration.pushManager.subscribe(subscribeOptions);
    } catch (error: unknown) {
      if (!(error instanceof DOMException) || error.name !== 'InvalidStateError') {
        throw error;
      }
      const subscriptionWithOldKey = await registration.pushManager.getSubscription();
      await subscriptionWithOldKey?.unsubscribe();
      return registration.pushManager.subscribe(subscribeOptions);
    }
  }

  private async saveOnServer(subscription: PushSubscription): Promise<void> {
    await firstValueFrom(
      this.http.post<void>(`${this.pushUrl}/subscriptions`, toSubscriptionRequest(subscription)),
    );
    const accountHash = await this.currentAccountHash();
    if (accountHash !== null) {
      this.pushSavedDayStorage.rememberSavedToday(accountHash);
    }
  }

  private removeOnServer(subscription: PushSubscription) {
    return this.http.post<void>(`${this.pushUrl}/subscriptions/remove`, {
      endpoint: subscription.endpoint,
    });
  }

  private async findBrowserSubscription(): Promise<PushSubscription | null> {
    if (!isPushSupported()) {
      return null;
    }
    try {
      const registration = await navigator.serviceWorker.getRegistration(PUSH_WORKER_SCOPE);
      return registration ? await registration.pushManager.getSubscription() : null;
    } catch {
      return null;
    }
  }

  private hasCurrentServerKey(subscription: PushSubscription): boolean {
    const subscriptionServerKey = subscription.options?.applicationServerKey;
    if (!subscriptionServerKey || this.publicKey === null) {
      return true;
    }
    const subscriptionKeyBytes = new Uint8Array(subscriptionServerKey);
    const currentKeyBytes = base64UrlToBytes(this.publicKey);
    return (
      subscriptionKeyBytes.length === currentKeyBytes.length &&
      subscriptionKeyBytes.every((keyByte, index) => keyByte === currentKeyBytes[index])
    );
  }

  private async unsubscribeQuietly(subscription: PushSubscription): Promise<void> {
    await subscription.unsubscribe().catch(() => false);
  }

  private async currentAccountHash(): Promise<string | null> {
    const accountName = accountNameFromToken(this.authService.getToken());
    if (accountName === null) {
      return null;
    }
    try {
      const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(accountName));
      return bytesToBase64Url(new Uint8Array(digest));
    } catch {
      return null;
    }
  }
}

function toSubscriptionRequest(subscription: PushSubscription): PushSubscriptionRequest {
  const subscriptionJson = subscription.toJSON();
  return {
    endpoint: subscription.endpoint,
    keys: {
      p256dh: subscriptionJson.keys?.['p256dh'] ?? '',
      auth: subscriptionJson.keys?.['auth'] ?? '',
    },
  };
}

function accountNameFromToken(token: string | null): string | null {
  const payloadPart = token?.split('.')[1];
  if (!payloadPart) {
    return null;
  }
  try {
    const payloadText = new TextDecoder().decode(base64UrlToBytes(payloadPart));
    const payload: unknown = JSON.parse(payloadText);
    if (typeof payload !== 'object' || payload === null) {
      return null;
    }
    const subject = (payload as Record<string, unknown>)['sub'];
    return typeof subject === 'string' && subject !== '' ? subject : null;
  } catch {
    return null;
  }
}
