import { ApplicationInitStatus } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { readFileSync } from 'node:fs';

import { appConfig } from '../../app.config';
import { Role } from '../models/auth.model';
import { AuthService } from '../services/auth.service';
import { LanguageService } from '../services/language.service';

interface TitledPage {
  path: string;
  visitorRole: Role | null;
  englishTitle: string;
  arabicTitle: string;
}

const TITLED_PAGES: TitledPage[] = [
  {
    path: '/login',
    visitorRole: null,
    englishTitle: 'Dor - Sign in',
    arabicTitle: 'Dor - تسجيل الدخول',
  },
  {
    path: '/register',
    visitorRole: null,
    englishTitle: 'Dor - Create an account',
    arabicTitle: 'Dor - إنشاء حساب',
  },
  {
    path: '/student',
    visitorRole: 'STUDENT',
    englishTitle: 'Dor - My ticket',
    arabicTitle: 'Dor - تذكرتي',
  },
  {
    path: '/staff',
    visitorRole: 'STAFF',
    englishTitle: 'Dor - Staff desk',
    arabicTitle: 'Dor - شاشة الموظف',
  },
  {
    path: '/admin',
    visitorRole: 'ADMIN',
    englishTitle: 'Dor - Admin',
    arabicTitle: 'Dor - الإدارة',
  },
  {
    path: '/admin/users',
    visitorRole: 'ADMIN',
    englishTitle: 'Dor - Users',
    arabicTitle: 'Dor - المستخدمون',
  },
  {
    path: '/admin/statistics',
    visitorRole: 'ADMIN',
    englishTitle: 'Dor - Daily statistics',
    arabicTitle: 'Dor - الإحصائيات اليومية',
  },
  {
    path: '/waiting-room',
    visitorRole: null,
    englishTitle: 'Dor - Waiting room',
    arabicTitle: 'Dor - غرفة الانتظار',
  },
];

describe('browser page titles', () => {
  let visitorRole: Role | null;

  beforeEach(async () => {
    visitorRole = null;
    document.title = '';
    vi.stubGlobal('localStorage', { getItem: () => null, setItem: () => undefined });
    TestBed.configureTestingModule({
      providers: [
        ...appConfig.providers,
        {
          provide: AuthService,
          useValue: { role: () => visitorRole, isLoggedIn: () => visitorRole !== null },
        },
      ],
    });
    await TestBed.inject(ApplicationInitStatus).donePromise;
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    document.documentElement.lang = 'en';
    document.documentElement.dir = 'ltr';
  });

  async function openPage(page: TitledPage): Promise<void> {
    visitorRole = page.visitorRole;
    await TestBed.inject(Router).navigateByUrl(page.path);
  }

  function switchLanguage(): Promise<void> {
    return TestBed.inject(LanguageService).switchLanguage();
  }

  function expectBrowserTitle(expectedTitle: string): Promise<void> {
    return vi.waitFor(() => expect(document.title).toBe(expectedTitle));
  }

  it.each(TITLED_PAGES)('shows the English title on $path', async (page) => {
    await openPage(page);

    await expectBrowserTitle(page.englishTitle);
  });

  it.each(TITLED_PAGES)('shows the Arabic title on $path', async (page) => {
    await switchLanguage();

    await openPage(page);

    await expectBrowserTitle(page.arabicTitle);
  });

  it('updates the title of the open page when the language changes', async () => {
    const waitingRoom = TITLED_PAGES[7];
    await openPage(waitingRoom);

    await switchLanguage();
    await expectBrowserTitle(waitingRoom.arabicTitle);

    await switchLanguage();
    await expectBrowserTitle(waitingRoom.englishTitle);
  });

  it('shows the title of the next page in the newly chosen language', async () => {
    const [login, register] = TITLED_PAGES;
    await openPage(login);
    await switchLanguage();

    await openPage(register);

    await expectBrowserTitle(register.arabicTitle);
  });

  it('shows Dor as the title before the app starts', () => {
    const indexPage = new DOMParser().parseFromString(
      readFileSync('src/index.html', 'utf8'),
      'text/html',
    );

    expect(indexPage.title).toBe('Dor');
  });
});
