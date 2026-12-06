import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { environment } from '../../../../environments/environment';
import { LiveUpdateService } from '../../../core/live-updates/live-update.service';
import { AuthService } from '../../../core/services/auth.service';
import { installDialogSupport } from '../../../testing/dialog-support';
import { FakeLiveUpdateService } from '../../../testing/fake-live-update-service';
import { switchTestTranslationsToArabic } from '../../../testing/test-translations';
import { AdminHome } from './admin-home';

const servicesUrl = `${environment.apiUrl}/api/admin/services`;
const countersUrl = `${environment.apiUrl}/api/admin/counters`;

describe('AdminHome', () => {
  let fixture: ComponentFixture<AdminHome>;
  let httpTesting: HttpTestingController;
  let fakeLiveUpdateService: FakeLiveUpdateService;

  beforeAll(() => installDialogSupport());

  beforeEach(() => {
    fakeLiveUpdateService = new FakeLiveUpdateService();
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LiveUpdateService, useValue: fakeLiveUpdateService },
        { provide: AuthService, useValue: {} },
        provideRouter([]),
      ],
    });
    httpTesting = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AdminHome);
    fixture.detectChanges();
    httpTesting.expectNone(servicesUrl);
    httpTesting.expectNone(countersUrl);
    fakeLiveUpdateService.liveUpdateWatch.requestFirstLoad();
    httpTesting.expectOne(servicesUrl).flush([]);
    httpTesting.expectOne(countersUrl).flush([]);
    fixture.detectChanges();
  });

  afterEach(() => httpTesting.verify());

  it('watches the admin stream once for both panels', () => {
    expect(fakeLiveUpdateService.watchedLiveStreams).toEqual(['admin']);
  });

  it('asks both panels to load their lists again when a refresh is requested', () => {
    fakeLiveUpdateService.liveUpdateWatch.requestRefresh();

    httpTesting.expectOne(servicesUrl).flush([]);
    httpTesting.expectOne(countersUrl).flush([]);
  });

  it('firstLoadRequest_afterTheFirstLoad_sendsNoSecondRequest', () => {
    httpTesting.expectNone(servicesUrl);
    httpTesting.expectNone(countersUrl);
  });

  it('shows a link to the users page', () => {
    const usersLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a.users-link',
    );

    expect(usersLink?.textContent?.trim()).toBe('Manage users →');
    expect(usersLink?.querySelector('.text-arrow[aria-hidden="true"]')?.textContent).toBe('→');
    expect(usersLink?.getAttribute('href')).toBe('/admin/users');
  });

  it('shows a link to the daily statistics page', () => {
    const statisticsLink = (fixture.nativeElement as HTMLElement).querySelector<HTMLAnchorElement>(
      'a.statistics-link',
    );

    expect(statisticsLink?.textContent?.trim()).toBe('Daily statistics →');
    expect(statisticsLink?.querySelector('.text-arrow[aria-hidden="true"]')?.textContent).toBe('→');
    expect(statisticsLink?.getAttribute('href')).toBe('/admin/statistics');
  });

  it('sends no request when no refresh is requested', () => {
    httpTesting.expectNone(servicesUrl);
    httpTesting.expectNone(countersUrl);
  });
});

describe('AdminHome in Arabic', () => {
  let pageElement: HTMLElement;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: LiveUpdateService, useValue: new FakeLiveUpdateService() },
        { provide: AuthService, useValue: {} },
        provideRouter([]),
      ],
    });
    switchTestTranslationsToArabic();
    const fixture = TestBed.createComponent(AdminHome);
    fixture.detectChanges();
    pageElement = fixture.nativeElement as HTMLElement;
  });

  it('shows the Arabic title and links', () => {
    expect(pageElement.querySelector('h1')?.textContent?.trim()).toBe('الإدارة');
    expect(pageElement.querySelector('a.users-link')?.textContent?.trim()).toBe(
      'إدارة المستخدمين →',
    );
    expect(pageElement.querySelector('a.statistics-link')?.textContent?.trim()).toBe(
      'الإحصائيات اليومية →',
    );
  });

  it('shows the Arabic section group label and section names', () => {
    const sectionLabels = Array.from(pageElement.querySelectorAll('.segmented-control-label')).map(
      (label) => label.textContent?.trim(),
    );

    expect(pageElement.querySelector('[role="radiogroup"]')?.getAttribute('aria-label')).toBe(
      'القسم',
    );
    expect(sectionLabels).toEqual(['الخدمات', 'الشبابيك']);
  });
});
