import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  TestRequest,
  provideHttpClientTesting,
} from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { UserPage, UserRole, UserRow } from '../../../core/models/user-role.model';
import { isolateText } from '../../../core/translations/isolate-text';
import { AuthService } from '../../../core/services/auth.service';
import { installDialogSupport } from '../../../testing/dialog-support';
import { switchTestTranslationsToArabic } from '../../../testing/test-translations';
import { UserRolesPage } from './user-roles-page';

const USERS_URL = `${environment.apiUrl}/api/admin/users`;

const ann: UserRow = {
  id: 3,
  fullName: 'Ann Lee',
  email: 'lee@example.com',
  role: 'STUDENT',
  currentUser: false,
};
const bob: UserRow = {
  id: 4,
  fullName: 'Bob Stone',
  email: 'bob@example.com',
  role: 'ADMIN',
  currentUser: false,
};
const carl: UserRow = {
  id: 5,
  fullName: 'Carl Diaz',
  email: 'carl@example.com',
  role: 'STAFF',
  currentUser: false,
};
const officeAdmin: UserRow = {
  id: 1,
  fullName: 'Office Admin',
  email: 'admin@dor.com',
  role: 'ADMIN',
  currentUser: true,
};

function pageOf(users: UserRow[], page = 0, totalPages = 1, totalUsers = users.length): UserPage {
  return { users, page, size: 20, totalUsers, totalPages };
}

describe('UserRolesPage', () => {
  let fixture: ComponentFixture<UserRolesPage>;
  let pageElement: HTMLElement;
  let httpTesting: HttpTestingController;

  beforeAll(() => installDialogSupport());

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { logout: vi.fn() } },
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserRolesPage);
    pageElement = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    try {
      httpTesting.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  function expectListRequest(): TestRequest {
    return httpTesting.expectOne(
      (request) => request.url === USERS_URL && request.method === 'GET',
    );
  }

  function expectNoListRequest(): void {
    httpTesting.expectNone((request) => request.url === USERS_URL && request.method === 'GET');
  }

  function expectRoleRequest(user: UserRow): TestRequest {
    return httpTesting.expectOne(`${USERS_URL}/${user.id}/role`);
  }

  function expectNoRoleRequest(): void {
    httpTesting.expectNone((request) => request.url.endsWith('/role'));
  }

  function loadFirstPage(users: UserRow[], totalPages = 1): void {
    expectListRequest().flush(pageOf(users, 0, totalPages));
    fixture.detectChanges();
  }

  function typeSearch(text: string): void {
    const searchInput = pageElement.querySelector<HTMLInputElement>('#user-search')!;
    searchInput.value = text;
    searchInput.dispatchEvent(new Event('input'));
  }

  function waitForSearchDelay(): void {
    vi.advanceTimersByTime(300);
    fixture.detectChanges();
  }

  function roleSelects(): HTMLSelectElement[] {
    return Array.from(pageElement.querySelectorAll<HTMLSelectElement>('app-user-role-row select'));
  }

  function selectOf(user: UserRow): HTMLSelectElement {
    const select = roleSelects().find(
      (roleSelect) =>
        roleSelect.getAttribute('aria-label') === `Change role for ${isolateText(user.fullName)}`,
    );
    return select!;
  }

  function chooseRole(user: UserRow, role: UserRole): void {
    const select = selectOf(user);
    select.value = role;
    select.dispatchEvent(new Event('change'));
    fixture.detectChanges();
  }

  function textOf(selector: string): string | undefined {
    return pageElement.querySelector(selector)?.textContent?.trim();
  }

  function chipTexts(): (string | undefined)[] {
    return Array.from(pageElement.querySelectorAll('app-user-role-row .state-chip')).map((chip) =>
      chip.textContent?.trim(),
    );
  }

  function click(selector: string): void {
    pageElement.querySelector<HTMLButtonElement>(selector)!.click();
    fixture.detectChanges();
  }

  function confirmationIsOpen(): boolean {
    return pageElement.querySelector('dialog')!.hasAttribute('open');
  }

  function confirmationButton(label: string): HTMLButtonElement {
    return Array.from(pageElement.querySelectorAll<HTMLButtonElement>('dialog button')).find(
      (button) => button.textContent?.trim() === label,
    )!;
  }

  it('loads the first page once when the page opens', () => {
    const request = expectListRequest();

    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('size')).toBe('20');
    expect(request.request.params.has('search')).toBe(false);
    request.flush(pageOf([ann]));
    fixture.detectChanges();
    expectNoListRequest();
  });

  it('shows a back link to the admin page', () => {
    loadFirstPage([ann]);

    const backLink = pageElement.querySelector<HTMLAnchorElement>('a.back-link')!;
    expect(backLink.textContent?.trim()).toBe('← Admin');
    expect(backLink.querySelector('.text-arrow[aria-hidden="true"]')?.textContent).toBe('←');
    expect(backLink.getAttribute('href')).toBe('/admin');
  });

  it('shows a loading notice while the first page loads', () => {
    expect(textOf('.notice')).toBe('Loading users…');

    loadFirstPage([ann]);

    expect(pageElement.querySelector('.notice')).toBeNull();
  });

  it('shows each user with name, email and role', () => {
    loadFirstPage([ann, carl]);

    const names = Array.from(pageElement.querySelectorAll('.list-row-name')).map((name) =>
      name.textContent?.trim(),
    );
    const emails = Array.from(pageElement.querySelectorAll('.list-row-detail')).map((email) =>
      email.textContent?.trim(),
    );
    expect(names).toEqual(['Ann Lee', 'Carl Diaz']);
    expect(emails).toEqual(['lee@example.com', 'carl@example.com']);
    expect(chipTexts()).toEqual(['Student', 'Staff']);
  });

  it('shows an error with a try again button when loading fails', () => {
    expectListRequest().flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(textOf('.load-error .alert')).toBe('Could not load the users.');
    expect(textOf('.retry-button')).toBe('Try again');
    expect(pageElement.querySelector('app-user-role-row')).toBeNull();
  });

  it('loads the same page again when try again is pressed', () => {
    expectListRequest().flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    click('.retry-button');

    const request = expectListRequest();
    expect(request.request.params.get('page')).toBe('0');
    request.flush(pageOf([ann]));
    fixture.detectChanges();
    expect(pageElement.querySelector('.load-error')).toBeNull();
  });

  it('shows the empty state with the search text when no user matches', () => {
    loadFirstPage([ann]);
    typeSearch('zzz');
    waitForSearchDelay();

    expectListRequest().flush(pageOf([], 0, 0));
    fixture.detectChanges();

    expect(textOf('.empty-state-title')).toBe(`No users match "${isolateText('zzz')}"`);
  });

  it('shows the loaded search text in the empty state, not the text still being typed', () => {
    loadFirstPage([ann]);
    typeSearch('zzz');
    waitForSearchDelay();
    expectListRequest().flush(pageOf([], 0, 0));
    fixture.detectChanges();

    typeSearch('zzzy');
    fixture.detectChanges();

    expect(textOf('.empty-state-title')).toBe(`No users match "${isolateText('zzz')}"`);
    waitForSearchDelay();
    expectListRequest().flush(pageOf([], 0, 0));
  });

  it('clears the search when clear search is pressed', () => {
    loadFirstPage([ann]);
    typeSearch('zzz');
    waitForSearchDelay();
    expectListRequest().flush(pageOf([], 0, 0));
    fixture.detectChanges();

    click('.clear-search');
    waitForSearchDelay();

    const request = expectListRequest();
    expect(request.request.params.has('search')).toBe(false);
    expect(pageElement.querySelector<HTMLInputElement>('#user-search')?.value).toBe('');
    request.flush(pageOf([ann]));
  });

  it('waits 300 ms after typing before it searches', () => {
    loadFirstPage([ann]);

    typeSearch('ann');
    vi.advanceTimersByTime(299);
    expectNoListRequest();
    vi.advanceTimersByTime(1);

    expect(expectListRequest().request.params.get('search')).toBe('ann');
  });

  it('cancels the older request when a new search starts', () => {
    loadFirstPage([ann, carl]);
    typeSearch('a');
    waitForSearchDelay();
    const olderRequest = expectListRequest();

    typeSearch('carl');
    waitForSearchDelay();
    const newerRequest = expectListRequest();

    expect(olderRequest.cancelled).toBe(true);
    newerRequest.flush(pageOf([carl]));
    fixture.detectChanges();
    expect(chipTexts()).toEqual(['Staff']);
  });

  it('sends no request when the search text did not change', () => {
    loadFirstPage([ann]);

    typeSearch('   ');
    waitForSearchDelay();
    expectNoListRequest();

    typeSearch('ann');
    waitForSearchDelay();
    expectListRequest().flush(pageOf([ann]));
    typeSearch(' ann ');
    waitForSearchDelay();
    expectNoListRequest();
  });

  it('goes back to the first page on a new search', () => {
    loadFirstPage([ann], 2);
    click('.next-page');
    expectListRequest().flush(pageOf([carl], 1, 2));
    fixture.detectChanges();

    typeSearch('ann');
    waitForSearchDelay();

    const request = expectListRequest();
    expect(request.request.params.get('page')).toBe('0');
    expect(request.request.params.get('search')).toBe('ann');
    request.flush(pageOf([ann]));
  });

  it('loads the next page when next is pressed', () => {
    loadFirstPage([ann], 2);

    click('.next-page');

    const request = expectListRequest();
    expect(request.request.params.get('page')).toBe('1');
    request.flush(pageOf([carl], 1, 2));
    fixture.detectChanges();
    expect(chipTexts()).toEqual(['Staff']);
  });

  it('cancels the older page request when a newer request starts', () => {
    loadFirstPage([ann], 2);
    click('.next-page');
    const pageRequest = expectListRequest();

    typeSearch('carl');
    waitForSearchDelay();
    const searchRequest = expectListRequest();

    expect(pageRequest.cancelled).toBe(true);
    searchRequest.flush(pageOf([carl]));
    fixture.detectChanges();
    expect(textOf('.page-number')).toBe('Page 1 of 1');
  });

  it('shows the page number counted from one', () => {
    loadFirstPage([ann], 3);

    expect(textOf('.page-number')).toBe('Page 1 of 3');
  });

  it('disables previous on the first page and next on the last page', () => {
    loadFirstPage([ann], 2);

    expect(pageElement.querySelector<HTMLButtonElement>('.previous-page')?.disabled).toBe(true);
    expect(pageElement.querySelector<HTMLButtonElement>('.next-page')?.disabled).toBe(false);

    click('.next-page');
    expectListRequest().flush(pageOf([carl], 1, 2));
    fixture.detectChanges();

    expect(pageElement.querySelector<HTMLButtonElement>('.previous-page')?.disabled).toBe(false);
    expect(pageElement.querySelector<HTMLButtonElement>('.next-page')?.disabled).toBe(true);
  });

  it('shows you and no role control in the row of the current user', () => {
    loadFirstPage([officeAdmin, ann]);

    expect(roleSelects().length).toBe(1);
    expect(textOf('.own-row-note')).toContain('You');
  });

  it('changes a role between student and staff without a confirmation', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');

    expect(confirmationIsOpen()).toBe(false);
    const request = expectRoleRequest(ann);
    expect(request.request.method).toBe('PATCH');
    expect(request.request.body).toEqual({ role: 'STAFF' });
    request.flush({ ...ann, role: 'STAFF' });
  });

  it('asks for a confirmation when the new role is admin', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'ADMIN');

    expect(confirmationIsOpen()).toBe(true);
    expect(textOf('dialog h3')).toBe(`Make ${isolateText('Ann Lee')} an admin?`);
    expectNoRoleRequest();

    confirmationButton('Make admin').click();
    fixture.detectChanges();

    const request = expectRoleRequest(ann);
    expect(request.request.body).toEqual({ role: 'ADMIN' });
    request.flush({ ...ann, role: 'ADMIN' });
  });

  it('asks for a confirmation when the old role is admin', () => {
    loadFirstPage([bob]);

    chooseRole(bob, 'STAFF');

    expect(confirmationIsOpen()).toBe(true);
    expect(textOf('dialog h3')).toBe(`Remove admin rights from ${isolateText('Bob Stone')}?`);
    expectNoRoleRequest();
    confirmationButton('Cancel').click();
    fixture.detectChanges();
  });

  it('sends nothing and keeps the old role when the confirmation is cancelled', () => {
    loadFirstPage([ann]);
    chooseRole(ann, 'ADMIN');

    confirmationButton('Cancel').click();
    fixture.detectChanges();

    expectNoRoleRequest();
    expect(confirmationIsOpen()).toBe(false);
    expect(selectOf(ann).value).toBe('STUDENT');
    expect(selectOf(ann).disabled).toBe(false);
    expect(chipTexts()).toEqual(['Student']);
  });

  describe('focus after a role change', () => {
    beforeEach(() => document.body.appendChild(pageElement));

    afterEach(() => pageElement.remove());

    function searchInput(): HTMLInputElement {
      return pageElement.querySelector<HTMLInputElement>('#user-search')!;
    }

    it('returns focus to the role select of that user when the confirmation is cancelled', () => {
      loadFirstPage([ann, carl]);
      chooseRole(ann, 'ADMIN');

      confirmationButton('Cancel').click();
      fixture.detectChanges();

      expect(document.activeElement).toBe(selectOf(ann));
    });

    it('returns focus to the role select once a confirmed change is saved', () => {
      loadFirstPage([ann, carl]);
      chooseRole(ann, 'ADMIN');
      confirmationButton('Make admin').click();
      fixture.detectChanges();
      expect(document.activeElement).not.toBe(selectOf(ann));

      expectRoleRequest(ann).flush({ ...ann, role: 'ADMIN' });
      fixture.detectChanges();

      expect(document.activeElement).toBe(selectOf(ann));
    });

    it('returns focus to the role select after a direct change when the browser dropped it', () => {
      loadFirstPage([ann, carl]);
      const annSelect = selectOf(ann);
      annSelect.focus();
      annSelect.value = 'STAFF';
      annSelect.dispatchEvent(new Event('change'));
      annSelect.blur();
      fixture.detectChanges();
      expect(document.activeElement).toBe(document.body);

      expectRoleRequest(ann).flush({ ...ann, role: 'STAFF' });
      fixture.detectChanges();

      expect(document.activeElement).toBe(selectOf(ann));
    });

    it('does not move focus when the user has focused another element meanwhile', () => {
      loadFirstPage([ann, carl]);
      chooseRole(ann, 'STAFF');
      searchInput().focus();

      expectRoleRequest(ann).flush({ ...ann, role: 'STAFF' });
      fixture.detectChanges();

      expect(document.activeElement).toBe(searchInput());
    });

    it('returns focus to the search field when the user no longer exists', () => {
      loadFirstPage([ann, carl]);
      chooseRole(ann, 'ADMIN');
      confirmationButton('Make admin').click();
      fixture.detectChanges();

      expectRoleRequest(ann).flush(null, { status: 404, statusText: 'Not Found' });
      fixture.detectChanges();
      expectListRequest().flush(pageOf([carl]));
      fixture.detectChanges();

      expect(document.activeElement).toBe(searchInput());
    });
  });

  it('updates the row from the server answer without loading the list again', () => {
    loadFirstPage([ann, carl]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush({ ...ann, role: 'STAFF' });
    fixture.detectChanges();

    expect(chipTexts()).toEqual(['Staff', 'Staff']);
    expect(selectOf(ann).value).toBe('STAFF');
    expectNoListRequest();
  });

  it('shows a success message after a role change', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush({ ...ann, role: 'STAFF' });
    fixture.detectChanges();

    expect(textOf('.success-message')).toBe(
      `${isolateText('Ann Lee')} is now Staff. ${isolateText('Ann Lee')} must sign in again.`,
    );
  });

  it('shows the server message and keeps the old role on a conflict', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush(
      { message: "Cancel or finish this student's ticket first." },
      { status: 409, statusText: 'Conflict' },
    );
    fixture.detectChanges();

    expect(textOf('.change-error')).toBe("Cancel or finish this student's ticket first.");
    expect(selectOf(ann).value).toBe('STUDENT');
    expect(chipTexts()).toEqual(['Student']);
    expectNoListRequest();
  });

  it('reloads the list once when the user was not found', () => {
    loadFirstPage([ann, carl]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush(
      { message: 'User not found.' },
      { status: 404, statusText: 'Not Found' },
    );
    fixture.detectChanges();

    const reload = expectListRequest();
    expect(reload.request.params.get('page')).toBe('0');
    reload.flush(pageOf([carl]));
    fixture.detectChanges();
    expectNoListRequest();
    expect(textOf('.change-error')).toBe('This user no longer exists. The list is refreshed.');
    expect(chipTexts()).toEqual(['Staff']);
  });

  it('reloads only once after a not found answer, even when the reload fails', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush(null, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expectListRequest().flush(null, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expectNoListRequest();
    expect(textOf('.load-error .alert')).toBe('Could not load the users.');
  });

  it('shows a message when the role is not valid', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush(null, { status: 400, statusText: 'Bad Request' });
    fixture.detectChanges();

    expect(textOf('.change-error')).toBe('This role is not valid. Choose Student, Staff or Admin.');
    expect(selectOf(ann).value).toBe('STUDENT');
  });

  it('shows a message when access is forbidden', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush(null, { status: 403, statusText: 'Forbidden' });
    fixture.detectChanges();

    expect(textOf('.change-error')).toBe(
      'You do not have access to this page. Please sign in again.',
    );
  });

  it('shows the connection message when the server cannot be reached', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).error(new ProgressEvent('error'));
    fixture.detectChanges();

    expect(textOf('.change-error')).toBe(
      'Could not reach the server. Check your connection and try again.',
    );
  });

  it('leaves an expired session to the session handler without an error message', () => {
    loadFirstPage([ann]);

    chooseRole(ann, 'STAFF');
    expectRoleRequest(ann).flush(null, { status: 401, statusText: 'Unauthorized' });
    fixture.detectChanges();

    expect(pageElement.querySelector('[role="alert"]')).toBeNull();
    expectNoListRequest();
  });

  it('disables every role control while a role change is saved or the list loads', () => {
    loadFirstPage([ann, carl], 2);

    chooseRole(ann, 'STAFF');
    expect(roleSelects().map((select) => select.disabled)).toEqual([true, true]);
    expectRoleRequest(ann).flush({ ...ann, role: 'STAFF' });
    fixture.detectChanges();
    expect(roleSelects().map((select) => select.disabled)).toEqual([false, false]);

    click('.next-page');
    expect(roleSelects().map((select) => select.disabled)).toEqual([true, true]);
    expectListRequest().flush(pageOf([bob], 1, 2));
    fixture.detectChanges();
    expect(roleSelects().map((select) => select.disabled)).toEqual([false]);
  });

  it('blocks a second role change while one is saving', () => {
    loadFirstPage([ann, carl]);

    chooseRole(ann, 'STAFF');
    chooseRole(carl, 'STUDENT');

    expect(httpTesting.match((request) => request.url.endsWith('/role')).length).toBe(1);
  });

  it('sets automatic direction on the search field', () => {
    loadFirstPage([ann]);

    expect(pageElement.querySelector('#user-search')?.getAttribute('dir')).toBe('auto');
  });
});

describe('UserRolesPage in Arabic', () => {
  let fixture: ComponentFixture<UserRolesPage>;
  let pageElement: HTMLElement;
  let httpTesting: HttpTestingController;

  beforeAll(() => installDialogSupport());

  beforeEach(() => {
    vi.useFakeTimers();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: AuthService, useValue: { logout: vi.fn() } },
      ],
    });
    switchTestTranslationsToArabic();
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(UserRolesPage);
    pageElement = fixture.nativeElement as HTMLElement;
    fixture.detectChanges();
  });

  afterEach(() => {
    vi.useRealTimers();
    try {
      httpTesting.verify();
    } finally {
      TestBed.resetTestingModule();
    }
  });

  function listRequest(): TestRequest {
    return httpTesting.expectOne(
      (request) => request.url === USERS_URL && request.method === 'GET',
    );
  }

  function textOf(selector: string): string | undefined {
    return pageElement.querySelector(selector)?.textContent?.trim();
  }

  it('shows the Arabic title, column headings, role names and own row note', () => {
    listRequest().flush(pageOf([officeAdmin, ann, carl], 0, 2, 45));
    fixture.detectChanges();

    expect(textOf('h1')).toBe('المستخدمون');
    expect(textOf('label[for="user-search"]')).toBe('ابحث بالاسم أو البريد الإلكتروني');
    const headings = Array.from(pageElement.querySelectorAll('.column-headings span')).map((span) =>
      span.textContent?.trim(),
    );
    expect(headings).toEqual(['المستخدم', 'الدور', 'تغيير الدور']);
    const chips = Array.from(pageElement.querySelectorAll('.role-chip')).map((chip) =>
      chip.textContent?.trim(),
    );
    expect(chips).toEqual(['مدير', 'طالب', 'موظف']);
    expect(textOf('.own-row-note')).toContain('أنت');
  });

  it('shows the Arabic name of the admin page in the back link', () => {
    listRequest().flush(pageOf([ann]));
    fixture.detectChanges();

    expect(textOf('a.back-link')).toBe('← الإدارة');
  });

  it('shows the Arabic user count and page number, with the arrows hidden from screen readers', () => {
    listRequest().flush(pageOf([ann, carl], 0, 3, 45));
    fixture.detectChanges();

    expect(textOf('.list-group-footer')).toBe('45 مستخدمًا');
    expect(textOf('.page-number')).toBe('صفحة 1 من 3');
    expect(textOf('.previous-page')).toBe('‹ السابق');
    expect(textOf('.next-page')).toBe('التالي ›');
    expect(pageElement.querySelectorAll('.paging-controls [aria-hidden="true"]').length).toBe(2);
  });

  it.each([
    [1, 'مستخدم واحد'],
    [2, 'مستخدمان'],
    [5, '5 مستخدمين'],
    [100, '100 مستخدم'],
  ])('shows the Arabic plural form for %i users', (totalUsers, expectedText) => {
    listRequest().flush(pageOf([ann], 0, 1, totalUsers));
    fixture.detectChanges();

    expect(textOf('.list-group-footer')).toBe(expectedText);
  });

  it('shows the Arabic message with the isolated search text when no user matches', () => {
    listRequest().flush(pageOf([ann]));
    fixture.detectChanges();
    const searchInput = pageElement.querySelector<HTMLInputElement>('#user-search')!;
    searchInput.value = 'zzz';
    searchInput.dispatchEvent(new Event('input'));
    vi.advanceTimersByTime(300);

    listRequest().flush(pageOf([]));
    fixture.detectChanges();

    expect(textOf('.empty-state-title')).toBe(`لا يوجد مستخدمون يطابقون "${isolateText('zzz')}"`);
    expect(textOf('.clear-search')).toBe('مسح البحث');
  });

  it('shows the Arabic empty state when there are no users', () => {
    listRequest().flush(pageOf([]));
    fixture.detectChanges();

    expect(textOf('.empty-state-title')).toBe('لا يوجد مستخدمون بعد');
  });

  it('shows the Arabic success message after a role change', () => {
    listRequest().flush(pageOf([ann]));
    fixture.detectChanges();
    const roleSelect = pageElement.querySelector<HTMLSelectElement>('app-user-role-row select')!;
    roleSelect.value = 'STAFF';
    roleSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpTesting.expectOne(`${USERS_URL}/${ann.id}/role`).flush({ ...ann, role: 'STAFF' });
    fixture.detectChanges();

    expect(textOf('.success-message')).toBe(
      `تم تغيير دور ${isolateText('Ann Lee')} إلى موظف. على ${isolateText('Ann Lee')} تسجيل الدخول من جديد.`,
    );
  });

  it('shows the Arabic confirmation for removing admin rights', () => {
    listRequest().flush(pageOf([{ ...ann, role: 'ADMIN' }]));
    fixture.detectChanges();
    const roleSelect = pageElement.querySelector<HTMLSelectElement>('app-user-role-row select')!;
    roleSelect.value = 'STAFF';
    roleSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    expect(textOf('dialog h3')).toBe(`هل تريد إزالة صلاحيات المدير من ${isolateText('Ann Lee')}؟`);
    expect(textOf('#role-change-explanation')).toBe(
      `سيتغير دور ${isolateText('Ann Lee')} إلى موظف، ولن يتمكن من استخدام صفحات الإدارة.`,
    );
    const buttons = Array.from(pageElement.querySelectorAll('dialog button')).map((button) =>
      button.textContent?.trim(),
    );
    expect(buttons).toEqual(['إلغاء', 'إزالة صلاحيات المدير']);
  });

  it('shows the Arabic load failure with an Arabic Try again button', () => {
    listRequest().flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(textOf('.load-error .alert')).toBe('تعذّر تحميل المستخدمين.');
    expect(textOf('.retry-button')).toBe('أعد المحاولة');
  });

  it('shows the English server text and keeps the old role on a conflict', () => {
    listRequest().flush(pageOf([ann]));
    fixture.detectChanges();
    const roleSelect = pageElement.querySelector<HTMLSelectElement>('app-user-role-row select')!;
    roleSelect.value = 'STAFF';
    roleSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpTesting
      .expectOne(`${USERS_URL}/${ann.id}/role`)
      .flush({ message: 'Finish the ticket first.' }, { status: 409, statusText: 'Conflict' });
    fixture.detectChanges();

    expect(textOf('.change-error')).toBe('Finish the ticket first.');
  });

  it('shows the Arabic user not found message and loads the list again on a 404', () => {
    listRequest().flush(pageOf([ann]));
    fixture.detectChanges();
    const roleSelect = pageElement.querySelector<HTMLSelectElement>('app-user-role-row select')!;
    roleSelect.value = 'STAFF';
    roleSelect.dispatchEvent(new Event('change'));
    fixture.detectChanges();

    httpTesting
      .expectOne(`${USERS_URL}/${ann.id}/role`)
      .flush({}, { status: 404, statusText: 'Not Found' });
    listRequest().flush(pageOf([]));
    fixture.detectChanges();

    expect(textOf('.change-error')).toBe('هذا المستخدم لم يعد موجودًا. تم تحديث القائمة.');
  });
});
