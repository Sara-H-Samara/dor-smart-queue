import { TestBed } from '@angular/core/testing';

import { stubMemoryLocalStorage } from '../../testing/fake-push-browser';
import { PushSavedDayStorage } from './push-saved-day-storage';

const ACCOUNT_HASH = 'account-hash-of-student';
const OTHER_ACCOUNT_HASH = 'account-hash-of-other-student';
const SAVED_MOMENT = new Date(2026, 11, 1, 9, 30);
const SAME_DAY_LATER = new Date(2026, 11, 1, 23, 59);
const NEXT_DAY = new Date(2026, 11, 2, 0, 1);

describe('PushSavedDayStorage', () => {
  let pushSavedDayStorage: PushSavedDayStorage;

  beforeEach(() => {
    pushSavedDayStorage = TestBed.inject(PushSavedDayStorage);
  });

  afterEach(() => vi.unstubAllGlobals());

  it('isSavedTodayBy_sameAccountSameDay_returnsTrue', () => {
    stubMemoryLocalStorage();
    pushSavedDayStorage.rememberSavedToday(ACCOUNT_HASH, SAVED_MOMENT);

    expect(pushSavedDayStorage.isSavedTodayBy(ACCOUNT_HASH, SAME_DAY_LATER)).toBe(true);
    expect(pushSavedDayStorage.wasSavedBy(ACCOUNT_HASH)).toBe(true);
  });

  it('isSavedTodayBy_otherAccount_returnsFalse', () => {
    stubMemoryLocalStorage();
    pushSavedDayStorage.rememberSavedToday(ACCOUNT_HASH, SAVED_MOMENT);

    expect(pushSavedDayStorage.isSavedTodayBy(OTHER_ACCOUNT_HASH, SAME_DAY_LATER)).toBe(false);
    expect(pushSavedDayStorage.wasSavedBy(OTHER_ACCOUNT_HASH)).toBe(false);
  });

  it('isSavedTodayBy_sameAccountOtherDay_returnsFalseButWasSaved', () => {
    stubMemoryLocalStorage();
    pushSavedDayStorage.rememberSavedToday(ACCOUNT_HASH, SAVED_MOMENT);

    expect(pushSavedDayStorage.isSavedTodayBy(ACCOUNT_HASH, NEXT_DAY)).toBe(false);
    expect(pushSavedDayStorage.wasSavedBy(ACCOUNT_HASH)).toBe(true);
  });

  it('clear_afterSave_forgetsAccount', () => {
    stubMemoryLocalStorage();
    pushSavedDayStorage.rememberSavedToday(ACCOUNT_HASH, SAVED_MOMENT);

    pushSavedDayStorage.clear();

    expect(pushSavedDayStorage.wasSavedBy(ACCOUNT_HASH)).toBe(false);
  });

  it('readRecord_corruptStoredText_treatsAsNotSaved', () => {
    const storedValues = stubMemoryLocalStorage();
    storedValues.set('dor_push_saved', '{not json');

    expect(pushSavedDayStorage.wasSavedBy(ACCOUNT_HASH)).toBe(false);
  });

  it('anyMethod_blockedStorage_neverThrowsAndReportsNotSaved', () => {
    const blockedStorageAccess = () => {
      throw new Error('blocked');
    };
    vi.stubGlobal('localStorage', {
      getItem: blockedStorageAccess,
      setItem: blockedStorageAccess,
      removeItem: blockedStorageAccess,
    });

    expect(() => pushSavedDayStorage.rememberSavedToday(ACCOUNT_HASH, SAVED_MOMENT)).not.toThrow();
    expect(() => pushSavedDayStorage.clear()).not.toThrow();
    expect(pushSavedDayStorage.isSavedTodayBy(ACCOUNT_HASH, SAVED_MOMENT)).toBe(false);
    expect(pushSavedDayStorage.wasSavedBy(ACCOUNT_HASH)).toBe(false);
  });
});
