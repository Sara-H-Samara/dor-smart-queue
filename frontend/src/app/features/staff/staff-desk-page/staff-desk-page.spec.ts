import { HttpErrorResponse } from '@angular/common/http';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { Subject, of } from 'rxjs';

import { LiveUpdateService } from '../../../core/live-updates/live-update.service';
import {
  AvailableCounter,
  CalledStudent,
  WaitingList,
} from '../../../core/models/staff-desk.model';
import { AuthService } from '../../../core/services/auth.service';
import { ChosenCounterStorage } from '../../../core/services/chosen-counter-storage';
import { StaffCounterService } from '../../../core/services/staff-counter.service';
import { StaffDeskService } from '../../../core/services/staff-desk.service';
import { isolateText } from '../../../core/translations/isolate-text';
import {
  installDialogSupport,
  installDialogSupportThatFocusesFirstControl,
} from '../../../testing/dialog-support';
import { FakeLiveUpdateService } from '../../../testing/fake-live-update-service';
import { failingRequestWithMessage, failingRequestWithStatus } from '../../../testing/http-failure';
import {
  provideActiveLanguage,
  switchTestTranslationsToArabic,
} from '../../../testing/test-translations';
import { StaffDeskPage } from './staff-desk-page';

const counterTwo: AvailableCounter = {
  id: 2,
  name: 'Counter 2',
  serviceId: 5,
  serviceName: 'Course registration',
};
const counterThree: AvailableCounter = {
  id: 3,
  name: 'Counter 3',
  serviceId: 6,
  serviceName: 'Document requests',
};
const calledStudent: CalledStudent = {
  id: 14,
  ticketCode: 'R-014',
  studentName: 'Sample Student',
  status: 'CALLED',
  calledAt: '2026-11-16T09:30:00',
  counterName: 'Counter 2',
  millisecondsUntilNoShow: null,
  noShowTimeoutSeconds: null,
  noShowDeadline: null,
};
const emptyWaitingList: WaitingList = { waitingCount: 0, tickets: [] };
const twoWaitingList: WaitingList = {
  waitingCount: 2,
  tickets: [
    { ticketCode: 'R-015', createdAt: '2026-11-16T09:31:00' },
    { ticketCode: 'R-016', createdAt: '2026-11-16T09:32:00' },
  ],
};
const oneWaitingList: WaitingList = {
  waitingCount: 1,
  tickets: [{ ticketCode: 'R-017', createdAt: '2026-11-16T09:33:00' }],
};

describe('StaffDeskPage', () => {
  let listAvailableCounters: ReturnType<typeof vi.fn>;
  let fetchCurrentStudent: ReturnType<typeof vi.fn>;
  let fetchWaitingList: ReturnType<typeof vi.fn>;
  let callNextStudent: ReturnType<typeof vi.fn>;
  let markTicketDone: ReturnType<typeof vi.fn>;
  let markTicketNoShow: ReturnType<typeof vi.fn>;
  let readChosenCounter: ReturnType<typeof vi.fn>;
  let saveChosenCounter: ReturnType<typeof vi.fn>;
  let clearChosenCounter: ReturnType<typeof vi.fn>;
  let logout: ReturnType<typeof vi.fn>;
  let navigateByUrl: ReturnType<typeof vi.fn>;
  let fakeLiveUpdateService: FakeLiveUpdateService;

  beforeAll(() => installDialogSupport());

  beforeEach(() => {
    listAvailableCounters = vi.fn(() => of([counterTwo, counterThree]));
    fetchCurrentStudent = vi.fn(() => of(null));
    fetchWaitingList = vi.fn(() => of(emptyWaitingList));
    callNextStudent = vi.fn();
    markTicketDone = vi.fn();
    markTicketNoShow = vi.fn();
    readChosenCounter = vi.fn(() => 2);
    saveChosenCounter = vi.fn();
    clearChosenCounter = vi.fn();
    logout = vi.fn();
    navigateByUrl = vi.fn();
    fakeLiveUpdateService = new FakeLiveUpdateService();

    TestBed.configureTestingModule({
      providers: [
        { provide: LiveUpdateService, useValue: fakeLiveUpdateService },
        { provide: StaffCounterService, useValue: { listAvailableCounters } },
        {
          provide: StaffDeskService,
          useValue: {
            fetchCurrentStudent,
            fetchWaitingList,
            callNextStudent,
            markTicketDone,
            markTicketNoShow,
          },
        },
        {
          provide: ChosenCounterStorage,
          useValue: { read: readChosenCounter, save: saveChosenCounter, clear: clearChosenCounter },
        },
        { provide: AuthService, useValue: { logout } },
        { provide: Router, useValue: { navigateByUrl } },
      ],
    });
  });

  function createPageBeforeFirstLoad(): ComponentFixture<StaffDeskPage> {
    const fixture = TestBed.createComponent(StaffDeskPage);
    fixture.detectChanges();
    return fixture;
  }

  async function createPage(): Promise<ComponentFixture<StaffDeskPage>> {
    const fixture = createPageBeforeFirstLoad();
    fakeLiveUpdateService.liveUpdateWatch.requestFirstLoad();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  function pageElement(fixture: ComponentFixture<StaffDeskPage>): HTMLElement {
    return fixture.nativeElement as HTMLElement;
  }

  function buttonWithText(
    fixture: ComponentFixture<StaffDeskPage>,
    text: string,
  ): HTMLButtonElement | undefined {
    return Array.from(pageElement(fixture).querySelectorAll('button')).find(
      (button) => button.textContent?.trim() === text,
    );
  }

  function waitingCountText(count: number, serviceName: string): string {
    return `${count} waiting for ${isolateText(serviceName)}`;
  }

  function counterSummaryText(counterName: string, serviceName: string): string {
    return `${isolateText(counterName)} · ${isolateText(serviceName)}`;
  }

  function textOf(fixture: ComponentFixture<StaffDeskPage>, selector: string): string | undefined {
    return pageElement(fixture).querySelector(selector)?.textContent?.replace(/\s+/g, ' ').trim();
  }

  function isCounterPickerOpen(fixture: ComponentFixture<StaffDeskPage>): boolean {
    return pageElement(fixture).querySelector('dialog')!.hasAttribute('open');
  }

  async function clickAndSettle(
    fixture: ComponentFixture<StaffDeskPage>,
    button: HTMLButtonElement | undefined,
  ): Promise<void> {
    button?.click();
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
  }

  async function changeToCounterThree(fixture: ComponentFixture<StaffDeskPage>): Promise<void> {
    await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));
    const counterThreeButton = Array.from(
      pageElement(fixture).querySelectorAll<HTMLButtonElement>('.counter-option'),
    ).find((button) => button.textContent?.includes('Counter 3'));
    await clickAndSettle(fixture, counterThreeButton);
  }

  it('opens the counter picker and disables Call next when no counter is stored', async () => {
    readChosenCounter.mockReturnValue(null);

    const fixture = await createPage();

    expect(isCounterPickerOpen(fixture)).toBe(true);
    expect(textOf(fixture, '.empty-state-title')).toBe('No counter chosen');
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(true);
    expect(fetchCurrentStudent).not.toHaveBeenCalled();
    expect(fetchWaitingList).not.toHaveBeenCalled();
    expect(pageElement(fixture).querySelector('.waiting-count')).toBeNull();
  });

  it('shows the counter and service in the header when the stored counter is listed', async () => {
    const fixture = await createPage();

    expect(textOf(fixture, '.page-header-context')).toBe(
      counterSummaryText('Counter 2', 'Course registration'),
    );
    expect(fetchCurrentStudent).toHaveBeenCalledWith(2);
    expect(buttonWithText(fixture, 'Change counter')).toBeDefined();
  });

  it('clears the stored counter and asks to choose one when it is not in the list', async () => {
    readChosenCounter.mockReturnValue(99);

    const fixture = await createPage();

    expect(clearChosenCounter).toHaveBeenCalledTimes(1);
    expect(textOf(fixture, '.notice')).toBe('Your counter is no longer available. Choose another one.');
    expect(isCounterPickerOpen(fixture)).toBe(true);
    expect(pageElement(fixture).querySelector('.page-header-context')).toBeNull();
    expect(fetchCurrentStudent).not.toHaveBeenCalled();
  });

  it('shows the failure with Try again when the counter list fails', async () => {
    listAvailableCounters.mockReturnValue(failingRequestWithStatus(500));

    const fixture = await createPage();

    expect(textOf(fixture, '.alert')).toBe('Could not load the staff desk. Please try again.');
    expect(buttonWithText(fixture, 'Try again')).toBeDefined();
    expect(pageElement(fixture).querySelector('.call-next-button')).toBeNull();
  });

  it('shows the desk again when the staff member retries after a failed load', async () => {
    listAvailableCounters.mockReturnValueOnce(failingRequestWithStatus(500));
    const fixture = await createPage();

    await clickAndSettle(fixture, buttonWithText(fixture, 'Try again'));

    expect(pageElement(fixture).querySelector('.alert')).toBeNull();
    expect(textOf(fixture, '.page-header-context')).toBe(
      counterSummaryText('Counter 2', 'Course registration'),
    );
  });

  it('shows the server message with Try again when the called student fails to load', async () => {
    fetchCurrentStudent.mockReturnValue(failingRequestWithMessage(404, 'Counter not found.'));

    const fixture = await createPage();

    expect(textOf(fixture, '.alert')).toBe('Counter not found.');
    expect(buttonWithText(fixture, 'Try again')).toBeDefined();
  });

  it('enables Served and No-show and disables Call next when a student is called', async () => {
    fetchCurrentStudent.mockReturnValue(of(calledStudent));

    const fixture = await createPage();

    expect(textOf(fixture, '.ticket-code')).toBe('R-014');
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(true);
    expect(buttonWithText(fixture, 'Served')?.disabled).toBe(false);
    expect(buttonWithText(fixture, 'No-show')?.disabled).toBe(false);
  });

  it('enables Call next when nobody is called', async () => {
    const fixture = await createPage();

    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(false);
    expect(buttonWithText(fixture, 'Served')).toBeUndefined();
  });

  it('shows the idle line when nobody is called', async () => {
    const fixture = await createPage();

    expect(textOf(fixture, '.idle-ticket-message')).toBe('No student at your desk');
    expect(pageElement(fixture).textContent).not.toContain('Nobody is waiting');
  });

  it('shows the count line and a row for each waiting student', async () => {
    fetchWaitingList.mockReturnValue(of(twoWaitingList));

    const fixture = await createPage();

    expect(fetchWaitingList).toHaveBeenCalledWith(2);
    expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(2, 'Course registration'));
    expect(pageElement(fixture).querySelectorAll('.waiting-row')).toHaveLength(2);
    expect(textOf(fixture, '.waiting-row .list-row-name')).toBe('Course registration');
  });

  it('shows the called student, then Call next, then the waiting list', async () => {
    fetchWaitingList.mockReturnValue(of(twoWaitingList));

    const fixture = await createPage();

    const areaClasses = Array.from(pageElement(fixture).querySelector('.desk-columns')!.children).map(
      (areaElement) => areaElement.className,
    );
    expect(areaClasses).toEqual(['current-student-area', 'call-next-area', 'waiting-list-area']);
  });

  it('shows the choose-counter prompt before Call next when no counter is chosen', async () => {
    readChosenCounter.mockReturnValue(null);

    const fixture = await createPage();

    const areaClasses = Array.from(pageElement(fixture).querySelector('.desk-columns')!.children).map(
      (areaElement) => areaElement.className,
    );
    expect(areaClasses).toEqual(['choose-counter current-student-area', 'call-next-area']);
  });

  it('shows a zero count and keeps Call next enabled when the waiting list is empty', async () => {
    const fixture = await createPage();

    expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(0, 'Course registration'));
    expect(pageElement(fixture).querySelector('.waiting-heading')).toBeNull();
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(false);
  });

  it('shows no count line and no alert when the waiting list fails to load', async () => {
    fetchWaitingList.mockReturnValue(failingRequestWithStatus(500));

    const fixture = await createPage();

    expect(pageElement(fixture).querySelector('.waiting-count')).toBeNull();
    expect(pageElement(fixture).querySelector('.alert')).toBeNull();
    expect(pageElement(fixture).querySelector('.call-next-button')).not.toBeNull();
  });

  it('keeps the idle line and reloads the waiting list when nobody is waiting', async () => {
    callNextStudent.mockReturnValue(of(null));
    const fixture = await createPage();
    fetchWaitingList.mockClear();

    await clickAndSettle(fixture, buttonWithText(fixture, 'Call next'));

    expect(callNextStudent).toHaveBeenCalledWith(2);
    expect(fetchWaitingList).toHaveBeenCalledTimes(1);
    expect(textOf(fixture, '.idle-ticket-message')).toBe('No student at your desk');
    expect(pageElement(fixture).querySelector('.alert')).toBeNull();
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(false);
  });

  it('shows the reloaded waiting list after a student is called', async () => {
    fetchWaitingList.mockReturnValue(of(twoWaitingList));
    callNextStudent.mockReturnValue(of(calledStudent));
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(calledStudent));
    fetchWaitingList.mockReturnValue(of(oneWaitingList));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Call next'));

    expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
    expect(pageElement(fixture).querySelectorAll('.waiting-row')).toHaveLength(1);
  });

  it('shows the student card when a student is called', async () => {
    callNextStudent.mockReturnValue(of(calledStudent));
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(calledStudent));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Call next'));

    expect(textOf(fixture, '.ticket-code')).toBe('R-014');
    expect(textOf(fixture, '.service-name')).toBe('Sample Student');
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(true);
  });

  it('shows the server message and reloads the desk when the server answers with a conflict', async () => {
    callNextStudent.mockReturnValue(
      failingRequestWithMessage(409, 'This counter is already serving a student.'),
    );
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(calledStudent));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Call next'));

    expect(textOf(fixture, '.alert')).toBe('This counter is already serving a student.');
    expect(listAvailableCounters).toHaveBeenCalledTimes(2);
    expect(textOf(fixture, '.ticket-code')).toBe('R-014');
  });

  it('clears the chosen counter and asks to choose one when the counter is not found', async () => {
    callNextStudent.mockReturnValue(failingRequestWithMessage(404, 'Counter not found.'));
    const fixture = await createPage();
    listAvailableCounters.mockReturnValue(of([counterThree]));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Call next'));

    expect(clearChosenCounter).toHaveBeenCalledTimes(1);
    expect(textOf(fixture, '.alert')).toBe('Counter not found.');
    expect(textOf(fixture, '.empty-state-title')).toBe('No counter chosen');
    expect(isCounterPickerOpen(fixture)).toBe(true);
  });

  it('shows the generic message and does not reload the desk when the server fails', async () => {
    callNextStudent.mockReturnValue(failingRequestWithStatus(500));
    const fixture = await createPage();

    await clickAndSettle(fixture, buttonWithText(fixture, 'Call next'));

    expect(textOf(fixture, '.alert')).toBe('The action could not be completed. Please try again.');
    expect(listAvailableCounters).toHaveBeenCalledTimes(1);
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(false);
  });

  it('shows the idle line after a student is marked done', async () => {
    fetchCurrentStudent.mockReturnValue(of(calledStudent));
    markTicketDone.mockReturnValue(of({ ...calledStudent, status: 'DONE' }));
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(null));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Served'));

    expect(markTicketDone).toHaveBeenCalledWith(14);
    expect(textOf(fixture, '.idle-ticket-message')).toBe('No student at your desk');
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(false);
  });

  it('reloads the waiting list after a student is marked done', async () => {
    fetchCurrentStudent.mockReturnValue(of(calledStudent));
    markTicketDone.mockReturnValue(of({ ...calledStudent, status: 'DONE' }));
    fetchWaitingList.mockReturnValue(of(twoWaitingList));
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(null));
    fetchWaitingList.mockReturnValue(of(oneWaitingList));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Served'));

    expect(fetchWaitingList).toHaveBeenCalledTimes(2);
    expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
  });

  it('reloads the waiting list after a student is marked as a no-show', async () => {
    fetchCurrentStudent.mockReturnValue(of(calledStudent));
    markTicketNoShow.mockReturnValue(of({ ...calledStudent, status: 'NO_SHOW' }));
    fetchWaitingList.mockReturnValue(of(twoWaitingList));
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(null));
    fetchWaitingList.mockReturnValue(of(oneWaitingList));

    await clickAndSettle(fixture, buttonWithText(fixture, 'No-show'));

    expect(fetchWaitingList).toHaveBeenCalledTimes(2);
    expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
  });

  it('sends the no-show for the ticket and reloads the called student', async () => {
    fetchCurrentStudent.mockReturnValue(of(calledStudent));
    markTicketNoShow.mockReturnValue(of({ ...calledStudent, status: 'NO_SHOW' }));
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(null));

    await clickAndSettle(fixture, buttonWithText(fixture, 'No-show'));

    expect(markTicketNoShow).toHaveBeenCalledWith(14);
    expect(fetchCurrentStudent).toHaveBeenCalledTimes(2);
    expect(buttonWithText(fixture, 'No-show')).toBeUndefined();
  });

  it('shows the server message and reloads the called student when a no-show is rejected', async () => {
    fetchCurrentStudent.mockReturnValue(of(calledStudent));
    markTicketNoShow.mockReturnValue(
      failingRequestWithMessage(409, 'Only a called ticket can be marked as no-show.'),
    );
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(null));

    await clickAndSettle(fixture, buttonWithText(fixture, 'No-show'));

    expect(textOf(fixture, '.alert')).toBe('Only a called ticket can be marked as no-show.');
    expect(fetchCurrentStudent).toHaveBeenCalledTimes(2);
    expect(textOf(fixture, '.idle-ticket-message')).toBe('No student at your desk');
  });

  it('disables all buttons while the done request runs', async () => {
    fetchCurrentStudent.mockReturnValue(of(calledStudent));
    markTicketDone.mockReturnValue(new Subject<CalledStudent>());
    const fixture = await createPage();

    await clickAndSettle(fixture, buttonWithText(fixture, 'Served'));

    expect(buttonWithText(fixture, 'Served')?.disabled).toBe(true);
    expect(buttonWithText(fixture, 'No-show')?.disabled).toBe(true);
    expect(pageElement(fixture).querySelector<HTMLButtonElement>('.call-next-button')?.disabled).toBe(true);
  });

  it('saves the counter id and loads the called student when a counter is chosen', async () => {
    readChosenCounter.mockReturnValue(null);
    const fixture = await createPage();
    fetchCurrentStudent.mockReturnValue(of(calledStudent));

    const counterButton = Array.from(
      pageElement(fixture).querySelectorAll<HTMLButtonElement>('.counter-option'),
    ).find((button) => button.textContent?.includes('Counter 3'));
    await clickAndSettle(fixture, counterButton);

    expect(saveChosenCounter).toHaveBeenCalledWith(3);
    expect(fetchCurrentStudent).toHaveBeenCalledWith(3);
    expect(textOf(fixture, '.page-header-context')).toBe(counterSummaryText('Counter 3', 'Document requests'));
    expect(pageElement(fixture).querySelector('.notice')).toBeNull();
  });

  it("drops the old waiting list and loads the new counter's list when the counter changes", async () => {
    fetchWaitingList.mockReturnValue(of(twoWaitingList));
    const fixture = await createPage();
    const waitingListOfNewCounter = new Subject<WaitingList>();
    fetchWaitingList.mockReturnValue(waitingListOfNewCounter);

    await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));
    const counterButton = Array.from(
      pageElement(fixture).querySelectorAll<HTMLButtonElement>('.counter-option'),
    ).find((button) => button.textContent?.includes('Counter 3'));
    await clickAndSettle(fixture, counterButton);

    expect(fetchWaitingList).toHaveBeenLastCalledWith(3);
    expect(pageElement(fixture).querySelector('.waiting-count')).toBeNull();
    expect(pageElement(fixture).querySelector('.waiting-row')).toBeNull();

    waitingListOfNewCounter.next(oneWaitingList);
    fixture.detectChanges();

    expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Document requests'));
  });

  it("ignores a late answer for the old counter's waiting list after the counter changes", async () => {
    const waitingListOfOldCounter = new Subject<WaitingList>();
    fetchWaitingList.mockReturnValue(waitingListOfOldCounter);
    const fixture = await createPage();
    fetchWaitingList.mockReturnValue(of(oneWaitingList));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));
    const counterButton = Array.from(
      pageElement(fixture).querySelectorAll<HTMLButtonElement>('.counter-option'),
    ).find((button) => button.textContent?.includes('Counter 3'));
    await clickAndSettle(fixture, counterButton);
    waitingListOfOldCounter.next(twoWaitingList);
    fixture.detectChanges();

    expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Document requests'));
  });

  it('loads the student of the saved counter and then the student of the newly chosen counter', async () => {
    const studentAtCounterThree: CalledStudent = {
      ...calledStudent,
      id: 21,
      ticketCode: 'D-021',
      counterName: 'Counter 3',
    };
    fetchCurrentStudent.mockImplementation((counterId: number) =>
      of(counterId === 2 ? calledStudent : studentAtCounterThree),
    );

    const fixture = await createPage();

    expect(fetchCurrentStudent).toHaveBeenLastCalledWith(2);
    expect(textOf(fixture, '.ticket-code')).toBe('R-014');

    await changeToCounterThree(fixture);

    expect(fetchCurrentStudent).toHaveBeenLastCalledWith(3);
    expect(textOf(fixture, '.ticket-code')).toBe('D-021');
    expect(buttonWithText(fixture, 'Served')?.disabled).toBe(false);
  });

  it("does not load the old counter's student when Call next answers after the counter changed", async () => {
    const lateCallNextAnswer = new Subject<CalledStudent | null>();
    callNextStudent.mockReturnValue(lateCallNextAnswer);
    const fixture = await createPage();
    fetchCurrentStudent.mockImplementation((counterId: number) =>
      of(counterId === 2 ? calledStudent : null),
    );
    await clickAndSettle(fixture, buttonWithText(fixture, 'Call next'));

    await changeToCounterThree(fixture);
    lateCallNextAnswer.next(calledStudent);
    fixture.detectChanges();

    expect(buttonWithText(fixture, 'Served')).toBeUndefined();
    expect(buttonWithText(fixture, 'Call next')?.disabled).toBe(false);
    expect(fetchCurrentStudent).toHaveBeenLastCalledWith(3);
  });

  it('ignores a late student answer for the old counter after the counter changed', async () => {
    const lateStudentAnswer = new Subject<CalledStudent | null>();
    fetchCurrentStudent.mockReturnValueOnce(lateStudentAnswer);
    const fixture = await createPage();

    await changeToCounterThree(fixture);
    lateStudentAnswer.next(calledStudent);
    fixture.detectChanges();

    expect(buttonWithText(fixture, 'Served')).toBeUndefined();
    expect(textOf(fixture, '.idle-ticket-message')).toBe('No student at your desk');
    expect(fetchWaitingList).not.toHaveBeenCalledWith(2);
  });

  it('ignores a late student failure for the old counter after the counter changed', async () => {
    const lateStudentAnswer = new Subject<CalledStudent | null>();
    fetchCurrentStudent.mockReturnValueOnce(lateStudentAnswer);
    const fixture = await createPage();

    await changeToCounterThree(fixture);
    lateStudentAnswer.error(new HttpErrorResponse({ status: 500 }));
    fixture.detectChanges();

    expect(pageElement(fixture).querySelector('.alert')).toBeNull();
    expect(buttonWithText(fixture, 'Call next')?.disabled).toBe(false);
  });

  describe('with Arabic names', () => {
    beforeEach(() => {
      TestBed.configureTestingModule({ providers: [provideActiveLanguage('ar')] });
      switchTestTranslationsToArabic();
    });

    it('shows the isolated Arabic counter and service names in the header', async () => {
      const fixture = await createPage();

      expect(textOf(fixture, '.page-header-context')).toBe(
        counterSummaryText('شباك 2', 'تسجيل المقررات'),
      );
    });
  });

  describe('in Arabic', () => {
    beforeEach(() => switchTestTranslationsToArabic());

    it('shows the Arabic desk texts and the isolated counter summary for a called student', async () => {
      fetchCurrentStudent.mockReturnValue(of(calledStudent));

      const fixture = await createPage();

      expect(textOf(fixture, '.page-header-context')).toBe(
        counterSummaryText('Counter 2', 'Course registration'),
      );
      expect(textOf(fixture, '.current-student-heading')).toBe('الطالب الحالي');
      expect(buttonWithText(fixture, 'تغيير الشباك')).toBeDefined();
      expect(buttonWithText(fixture, 'نادِ التالي')).toBeDefined();
      expect(buttonWithText(fixture, 'تمت الخدمة')).toBeDefined();
      expect(buttonWithText(fixture, 'لم يحضر')).toBeDefined();
    });

    it('shows the Arabic waiting count and the Arabic waiting chips', async () => {
      fetchWaitingList.mockReturnValue(of(twoWaitingList));

      const fixture = await createPage();

      expect(textOf(fixture, '.waiting-count')).toBe(
        `شخصان في الانتظار لخدمة ${isolateText('Course registration')}`,
      );
      expect(textOf(fixture, '.waiting-heading')).toBe('في الانتظار');
    });

    it('shows the Arabic notice when the stored counter is not in the list', async () => {
      readChosenCounter.mockReturnValue(99);

      const fixture = await createPage();

      expect(textOf(fixture, '.notice')).toBe('شباكك لم يعد متاحًا. اختر شباكًا آخر.');
      expect(textOf(fixture, '.empty-state-title')).toBe('لم تختر شباكًا');
    });

    it('shows the Arabic failure message when the server sent no text', async () => {
      callNextStudent.mockReturnValue(failingRequestWithStatus(500));
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValue(of(null));

      await clickAndSettle(fixture, buttonWithText(fixture, 'نادِ التالي'));

      expect(textOf(fixture, '.alert')).toBe('تعذّر إكمال الإجراء. حاول مرة أخرى.');
    });

    it('shows the Arabic no connection message when the server cannot be reached', async () => {
      callNextStudent.mockReturnValue(failingRequestWithStatus(0));
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValue(of(null));

      await clickAndSettle(fixture, buttonWithText(fixture, 'نادِ التالي'));

      expect(textOf(fixture, '.alert')).toBe(
        'تعذّر الوصول إلى الخادم. تحقق من اتصالك وحاول مرة أخرى.',
      );
    });

    it('keeps the English server text when the server sent one', async () => {
      callNextStudent.mockReturnValue(
        failingRequestWithMessage(409, 'This counter is already serving a student.'),
      );
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValue(of(calledStudent));

      await clickAndSettle(fixture, buttonWithText(fixture, 'نادِ التالي'));

      expect(textOf(fixture, '.alert')).toBe('This counter is already serving a student.');
    });

    it('shows the Arabic Try again button when the desk fails to load', async () => {
      fetchCurrentStudent.mockReturnValue(failingRequestWithStatus(500));

      const fixture = await createPage();

      expect(textOf(fixture, '.alert')).toBe('تعذّر تحميل شاشة الموظف. حاول مرة أخرى.');
      expect(buttonWithText(fixture, 'أعد المحاولة')).toBeDefined();
    });
  });

  describe('live refresh of the desk', () => {
    afterEach(() => vi.useRealTimers());

    function requestRefresh(fixture: ComponentFixture<StaffDeskPage>): void {
      fakeLiveUpdateService.liveUpdateWatch.requestRefresh();
      fixture.detectChanges();
    }

    it('watches the staff stream once', async () => {
      await createPage();

      expect(fakeLiveUpdateService.watchedLiveStreams).toEqual(['staff']);
    });

    it('requests the list again and shows the new count after a refresh request', async () => {
      fetchWaitingList.mockReturnValue(of(twoWaitingList));
      const fixture = await createPage();
      fetchWaitingList.mockReturnValue(of(oneWaitingList));

      requestRefresh(fixture);

      expect(fetchWaitingList).toHaveBeenCalledTimes(2);
      expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
    });

    it('constructor_beforeFirstLoadRequest_doesNotFetchAnything', () => {
      createPageBeforeFirstLoad();

      expect(listAvailableCounters).not.toHaveBeenCalled();
      expect(fetchCurrentStudent).not.toHaveBeenCalled();
      expect(fetchWaitingList).not.toHaveBeenCalled();
    });

    it('firstLoadRequest_whenCounterIsChosen_runsCountersCurrentStudentAndWaitingListOnce', async () => {
      await createPage();

      expect(listAvailableCounters).toHaveBeenCalledTimes(1);
      expect(fetchCurrentStudent).toHaveBeenCalledTimes(1);
      expect(fetchWaitingList).toHaveBeenCalledTimes(1);
    });

    it('does not request the list again by itself over time', async () => {
      vi.useFakeTimers();
      await createPage();

      vi.advanceTimersByTime(60000);

      expect(fetchWaitingList).toHaveBeenCalledTimes(1);
    });

    it('asks for the called student again but not for the counters when a refresh is requested', async () => {
      const fixture = await createPage();

      requestRefresh(fixture);

      expect(fetchCurrentStudent).toHaveBeenCalledTimes(2);
      expect(fetchCurrentStudent).toHaveBeenLastCalledWith(2);
      expect(listAvailableCounters).toHaveBeenCalledTimes(1);
    });

    it('removes the student card and enables Call next when a refresh finds nobody called', async () => {
      fetchCurrentStudent.mockReturnValue(of(calledStudent));
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValue(of(null));

      requestRefresh(fixture);

      expect(buttonWithText(fixture, 'Served')).toBeUndefined();
      expect(buttonWithText(fixture, 'No-show')).toBeUndefined();
      expect(buttonWithText(fixture, 'Call next')?.disabled).toBe(false);
    });

    it('shows the student card when a refresh finds a newly called student', async () => {
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValue(of(calledStudent));

      requestRefresh(fixture);

      expect(buttonWithText(fixture, 'Served')?.disabled).toBe(false);
      expect(buttonWithText(fixture, 'Call next')?.disabled).toBe(true);
    });

    it('keeps the student card and still shows the new list when the called student request fails', async () => {
      fetchCurrentStudent.mockReturnValue(of(calledStudent));
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValue(failingRequestWithStatus(500));
      fetchWaitingList.mockReturnValue(of(oneWaitingList));

      requestRefresh(fixture);

      expect(buttonWithText(fixture, 'Served')).toBeDefined();
      expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
      expect(pageElement(fixture).querySelector('.alert')).toBeNull();
    });

    it('uses only the newest called student when refreshes are requested close together', async () => {
      const slowAnswer = new Subject<CalledStudent | null>();
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValueOnce(slowAnswer);
      fetchCurrentStudent.mockReturnValueOnce(of(null));

      requestRefresh(fixture);
      requestRefresh(fixture);
      slowAnswer.next(calledStudent);
      fixture.detectChanges();

      expect(buttonWithText(fixture, 'Served')).toBeUndefined();
    });

    it('ignores a late called student answer after a staff action reloaded the desk', async () => {
      const lateAnswer = new Subject<CalledStudent | null>();
      fetchCurrentStudent.mockReturnValue(of(calledStudent));
      markTicketDone.mockReturnValue(of({ ...calledStudent, status: 'DONE' }));
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValueOnce(lateAnswer);
      requestRefresh(fixture);
      fetchCurrentStudent.mockReturnValue(of(null));

      await clickAndSettle(fixture, buttonWithText(fixture, 'Served'));
      lateAnswer.next(calledStudent);
      fixture.detectChanges();

      expect(buttonWithText(fixture, 'Served')).toBeUndefined();
      expect(buttonWithText(fixture, 'Call next')?.disabled).toBe(false);
    });

    it('ignores a late called student answer after a staff action started', async () => {
      const lateAnswer = new Subject<CalledStudent | null>();
      fetchCurrentStudent.mockReturnValue(of(calledStudent));
      markTicketNoShow.mockReturnValue(new Subject<CalledStudent>());
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValueOnce(lateAnswer);
      requestRefresh(fixture);

      await clickAndSettle(fixture, buttonWithText(fixture, 'No-show'));
      lateAnswer.next(null);
      fixture.detectChanges();

      expect(buttonWithText(fixture, 'Served')).toBeDefined();
    });

    it('ignores a late called student answer for the old counter after the counter changes', async () => {
      const lateAnswer = new Subject<CalledStudent | null>();
      const fixture = await createPage();
      fetchCurrentStudent.mockReturnValueOnce(lateAnswer);
      requestRefresh(fixture);

      await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));
      const counterButton = Array.from(
        pageElement(fixture).querySelectorAll<HTMLButtonElement>('.counter-option'),
      ).find((button) => button.textContent?.includes('Counter 3'));
      await clickAndSettle(fixture, counterButton);
      lateAnswer.next(calledStudent);
      fixture.detectChanges();

      expect(buttonWithText(fixture, 'Served')).toBeUndefined();
    });

    it('uses only the newest answer when refreshes are requested close together', async () => {
      const slowAnswer = new Subject<WaitingList>();
      const fixture = await createPage();
      fetchWaitingList.mockReturnValueOnce(slowAnswer);
      fetchWaitingList.mockReturnValueOnce(of(oneWaitingList));

      requestRefresh(fixture);
      requestRefresh(fixture);
      slowAnswer.next(twoWaitingList);
      fixture.detectChanges();

      expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
      expect(fetchWaitingList).toHaveBeenCalledTimes(3);
    });

    it('keeps the last list and shows no alert when a request fails', async () => {
      fetchWaitingList.mockReturnValue(of(twoWaitingList));
      const fixture = await createPage();
      fetchWaitingList.mockReturnValue(failingRequestWithStatus(500));

      requestRefresh(fixture);

      expect(fetchWaitingList).toHaveBeenCalledTimes(2);
      expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(2, 'Course registration'));
      expect(pageElement(fixture).querySelector('.alert')).toBeNull();
    });

    it('requests again at the next refresh request after a failed request', async () => {
      const fixture = await createPage();
      fetchWaitingList.mockReturnValueOnce(failingRequestWithStatus(500));
      requestRefresh(fixture);
      fetchWaitingList.mockReturnValue(of(oneWaitingList));

      requestRefresh(fixture);

      expect(fetchWaitingList).toHaveBeenCalledTimes(3);
      expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
    });

    it('sends no request while a staff action is running', async () => {
      fetchCurrentStudent.mockReturnValue(of(calledStudent));
      markTicketDone.mockReturnValue(new Subject<CalledStudent>());
      const fixture = await createPage();
      await clickAndSettle(fixture, buttonWithText(fixture, 'Served'));

      requestRefresh(fixture);

      expect(fetchWaitingList).toHaveBeenCalledTimes(1);
      expect(fetchCurrentStudent).toHaveBeenCalledTimes(1);
    });

    it('sends no request when no counter is chosen', async () => {
      readChosenCounter.mockReturnValue(null);
      const fixture = await createPage();

      requestRefresh(fixture);

      expect(fetchWaitingList).not.toHaveBeenCalled();
    });

    it('sends no request when the desk failed to load', async () => {
      listAvailableCounters.mockReturnValue(failingRequestWithStatus(500));
      const fixture = await createPage();

      requestRefresh(fixture);

      expect(fetchWaitingList).not.toHaveBeenCalled();
    });

    it("ignores a late refresh answer for the old counter's list after the counter changes", async () => {
      const lateAnswer = new Subject<WaitingList>();
      const fixture = await createPage();
      fetchWaitingList.mockReturnValueOnce(lateAnswer);
      requestRefresh(fixture);
      fetchWaitingList.mockReturnValue(of(oneWaitingList));

      await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));
      const counterButton = Array.from(
        pageElement(fixture).querySelectorAll<HTMLButtonElement>('.counter-option'),
      ).find((button) => button.textContent?.includes('Counter 3'));
      await clickAndSettle(fixture, counterButton);
      lateAnswer.next(twoWaitingList);
      fixture.detectChanges();

      expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Document requests'));
    });

    it('ignores a late refresh answer after a staff action reloaded the list', async () => {
      const lateAnswer = new Subject<WaitingList>();
      fetchCurrentStudent.mockReturnValue(of(calledStudent));
      markTicketDone.mockReturnValue(of({ ...calledStudent, status: 'DONE' }));
      const fixture = await createPage();
      fetchWaitingList.mockReturnValueOnce(lateAnswer);
      requestRefresh(fixture);
      fetchCurrentStudent.mockReturnValue(of(null));
      fetchWaitingList.mockReturnValue(of(oneWaitingList));

      await clickAndSettle(fixture, buttonWithText(fixture, 'Served'));
      lateAnswer.next(twoWaitingList);
      fixture.detectChanges();

      expect(textOf(fixture, '.waiting-count')).toBe(waitingCountText(1, 'Course registration'));
    });

    it('sends no request after the page is destroyed', async () => {
      const fixture = await createPage();

      fixture.destroy();
      fakeLiveUpdateService.liveUpdateWatch.requestRefresh();

      expect(fetchWaitingList).toHaveBeenCalledTimes(1);
    });
  });

  describe('focus in the counter picker', () => {
    let attachedPageElement: HTMLElement | null = null;

    beforeAll(() => installDialogSupportThatFocusesFirstControl());

    afterAll(() => installDialogSupport());

    afterEach(() => {
      attachedPageElement?.remove();
      attachedPageElement = null;
    });

    async function createPageInDocument(): Promise<ComponentFixture<StaffDeskPage>> {
      const fixture = await createPage();
      attachedPageElement = pageElement(fixture);
      document.body.appendChild(attachedPageElement);
      return fixture;
    }

    it('puts focus on the first counter when the picker opens', async () => {
      const fixture = await createPageInDocument();

      await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));

      expect(document.activeElement?.textContent).toContain('Counter 2');
    });

    it('keeps focus inside the counter picker while the counter list reloads', async () => {
      const fixture = await createPageInDocument();
      listAvailableCounters.mockReturnValue(new Subject<AvailableCounter[]>());

      await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));

      const counterPicker = pageElement(fixture).querySelector('dialog')!;
      expect(counterPicker.contains(document.activeElement)).toBe(true);
    });
  });

  it('opens the picker and reloads the counter list when Change counter is clicked', async () => {
    const fixture = await createPage();
    listAvailableCounters.mockClear();

    await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));

    expect(isCounterPickerOpen(fixture)).toBe(true);
    expect(listAvailableCounters).toHaveBeenCalledTimes(1);
  });

  it('shows the server message in the picker when the counter list fails', async () => {
    const fixture = await createPage();
    listAvailableCounters.mockReturnValue(failingRequestWithMessage(500, 'Something broke.'));

    await clickAndSettle(fixture, buttonWithText(fixture, 'Change counter'));

    expect(pageElement(fixture).querySelector('dialog .alert')?.textContent?.trim()).toBe('Something broke.');
  });

  it('clears the chosen counter and goes to the login page when Sign out is clicked', async () => {
    const fixture = await createPage();

    await clickAndSettle(fixture, buttonWithText(fixture, 'Sign out'));

    expect(clearChosenCounter).toHaveBeenCalledTimes(1);
    expect(logout).toHaveBeenCalledTimes(1);
    expect(navigateByUrl).toHaveBeenCalledWith('/login');
  });

  describe('main heading', () => {
    function expectOneHiddenMainHeading(
      fixture: ComponentFixture<StaffDeskPage>,
      expectedText: string,
    ): void {
      const mainHeadings = pageElement(fixture).querySelectorAll('h1');
      expect(mainHeadings.length).toBe(1);
      expect(mainHeadings[0].matches('main > h1.visually-hidden')).toBe(true);
      expect(mainHeadings[0].textContent?.trim()).toBe(expectedText);
    }

    it('has one hidden main heading while the desk is loading', () => {
      const fixture = createPageBeforeFirstLoad();

      expect(textOf(fixture, '.notice')).toBe('Loading…');
      expectOneHiddenMainHeading(fixture, 'Staff desk');
    });

    it('has one hidden main heading when the desk fails to load', async () => {
      listAvailableCounters.mockReturnValue(failingRequestWithStatus(500));

      const fixture = await createPage();

      expect(buttonWithText(fixture, 'Try again')).toBeDefined();
      expectOneHiddenMainHeading(fixture, 'Staff desk');
    });

    it('has one hidden main heading when no counter is chosen', async () => {
      readChosenCounter.mockReturnValue(null);

      const fixture = await createPage();

      expect(textOf(fixture, '.empty-state-title')).toBe('No counter chosen');
      expectOneHiddenMainHeading(fixture, 'Staff desk');
    });

    it('has one hidden main heading when the desk is ready', async () => {
      const fixture = await createPage();

      expect(pageElement(fixture).querySelector('app-current-student-card')).not.toBeNull();
      expectOneHiddenMainHeading(fixture, 'Staff desk');
    });

    it('shows the main heading in Arabic', async () => {
      switchTestTranslationsToArabic();

      const fixture = await createPage();

      expectOneHiddenMainHeading(fixture, 'شاشة الموظف');
    });
  });
});
