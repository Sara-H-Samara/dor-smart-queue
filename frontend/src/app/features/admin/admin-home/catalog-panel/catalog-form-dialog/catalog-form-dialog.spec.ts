import { ComponentFixture, TestBed } from '@angular/core/testing';

import { CatalogItem } from '../../../../../core/models/catalog.model';
import { isolateText } from '../../../../../core/translations/isolate-text';
import { installDialogSupport } from '../../../../../testing/dialog-support';
import { switchTestTranslationsToArabic } from '../../../../../testing/test-translations';
import { CatalogFormDialog, CatalogFormValue } from './catalog-form-dialog';

const registrationService: CatalogItem = { id: 1, name: 'Registration', code: 'R', active: true };
const documentsService: CatalogItem = { id: 2, name: 'Documents', code: 'D', active: false };

describe('CatalogFormDialog', () => {
  let fixture: ComponentFixture<CatalogFormDialog>;
  let dialogElement: HTMLElement;

  beforeAll(() => installDialogSupport());

  beforeEach(() => {
    fixture = TestBed.createComponent(CatalogFormDialog);
    fixture.componentRef.setInput('idPrefix', 'counters');
    fixture.componentRef.setInput('heading', 'Add counter');
    dialogElement = fixture.nativeElement as HTMLElement;
  });

  function submitForm(): void {
    dialogElement.querySelector('form')?.dispatchEvent(new Event('submit', { cancelable: true }));
    fixture.detectChanges();
  }

  function selectedServiceText(): string | undefined {
    const select = dialogElement.querySelector<HTMLSelectElement>('select');
    return select?.selectedOptions[0]?.textContent?.trim();
  }

  it('shows the given heading and labels the name field Name', () => {
    fixture.componentRef.setInput('idPrefix', 'services');
    fixture.componentRef.setInput('heading', 'Add service');

    fixture.detectChanges();

    expect(dialogElement.querySelector('label[for="services-name"]')?.textContent?.trim()).toBe(
      'Name',
    );
    expect(dialogElement.querySelector('h3')?.textContent?.trim()).toBe('Add service');
  });

  it('lists the given services in the select and marks inactive ones', () => {
    fixture.componentRef.setInput('showServiceField', true);
    fixture.componentRef.setInput('serviceOptions', [registrationService, documentsService]);

    fixture.detectChanges();

    const optionTexts = Array.from(dialogElement.querySelectorAll('select option')).map((option) =>
      option.textContent?.trim(),
    );
    expect(optionTexts).toEqual([
      'Choose a service',
      'Registration',
      `${isolateText('Documents')} (inactive)`,
    ]);
    expect(dialogElement.querySelector('label[for="counters-service"]')?.textContent?.trim()).toBe(
      'Service',
    );
  });

  it('hides the select when the form has no service field', () => {
    fixture.detectChanges();

    expect(dialogElement.querySelector('select')).toBeNull();
  });

  it('selects the initial service when the form opens', () => {
    fixture.componentRef.setInput('showServiceField', true);
    fixture.componentRef.setInput('serviceOptions', [registrationService, documentsService]);
    fixture.detectChanges();

    fixture.componentInstance.open({ name: 'Counter 1', serviceId: 2 });
    fixture.detectChanges();

    expect(selectedServiceText()).toBe(`${isolateText('Documents')} (inactive)`);
  });

  it('shows a service error and emits nothing when no service is chosen', () => {
    const emittedValues: CatalogFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => emittedValues.push(value));
    fixture.componentRef.setInput('showServiceField', true);
    fixture.componentRef.setInput('serviceOptions', [registrationService]);
    fixture.detectChanges();
    fixture.componentInstance.open({ name: 'Counter 1' });

    submitForm();

    expect(emittedValues).toEqual([]);
    expect(dialogElement.querySelector('#counters-service-error')?.textContent?.trim()).toBe(
      'Choose a service.',
    );
  });

  it('emits the name and service id when both are filled in', () => {
    const emittedValues: CatalogFormValue[] = [];
    fixture.componentInstance.submitted.subscribe((value) => emittedValues.push(value));
    fixture.componentRef.setInput('showServiceField', true);
    fixture.componentRef.setInput('serviceOptions', [registrationService, documentsService]);
    fixture.detectChanges();
    fixture.componentInstance.open({ name: 'Counter 1', serviceId: 1 });

    submitForm();

    expect(emittedValues).toEqual([{ name: 'Counter 1', serviceId: 1 }]);
  });

  it('sets automatic direction on the name field and left-to-right on the code field', () => {
    fixture.componentRef.setInput('idPrefix', 'services');
    fixture.componentRef.setInput('showCodeField', true);

    fixture.detectChanges();

    expect(dialogElement.querySelector('#services-name')?.getAttribute('dir')).toBe('auto');
    expect(dialogElement.querySelector('#services-code')?.getAttribute('dir')).toBe('ltr');
  });

  it('shows the Arabic labels, options and buttons when the language is Arabic', () => {
    switchTestTranslationsToArabic();
    fixture.componentRef.setInput('showServiceField', true);
    fixture.componentRef.setInput('serviceOptions', [registrationService, documentsService]);

    fixture.detectChanges();

    const optionTexts = Array.from(dialogElement.querySelectorAll('select option')).map((option) =>
      option.textContent?.trim(),
    );
    expect(optionTexts).toEqual([
      'اختر خدمة',
      'Registration',
      `${isolateText('Documents')} (معطّل)`,
    ]);
    expect(dialogElement.querySelector('label[for="counters-name"]')?.textContent?.trim()).toBe(
      'الاسم',
    );
    expect(dialogElement.querySelector('label[for="counters-service"]')?.textContent?.trim()).toBe(
      'الخدمة',
    );
    expect(dialogElement.querySelector('.btn-quiet')?.textContent?.trim()).toBe('إلغاء');
  });

  it('shows the Arabic field errors after a submit with empty fields', () => {
    switchTestTranslationsToArabic();
    fixture.componentRef.setInput('idPrefix', 'services');
    fixture.componentRef.setInput('showCodeField', true);
    fixture.detectChanges();

    submitForm();

    const errorTexts = Array.from(dialogElement.querySelectorAll('.field-error')).map((error) =>
      error.textContent?.trim(),
    );
    expect(errorTexts).toEqual(['الاسم مطلوب.', 'أدخل حرفًا أو حرفين من الأحرف الإنجليزية.']);
  });

  it('shows the server text instead of the translated key in the alert', () => {
    fixture.componentRef.setInput('errorMessage', {
      key: 'common.errors.generic',
      serverText: 'The server said no.',
    });

    fixture.detectChanges();

    expect(dialogElement.querySelector('.alert')?.textContent?.trim()).toBe('The server said no.');
  });
});
