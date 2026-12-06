import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';

import { isolateText } from './isolate-text';
import { IsolateTextPipe } from './isolate-text.pipe';

@Component({
  imports: [IsolateTextPipe],
  template: '<span>{{ name | isolateText }}</span>',
})
class NameHost {
  name = 'Sara';
}

describe('IsolateTextPipe', () => {
  it('wraps the text the same way as isolateText', () => {
    expect(new IsolateTextPipe().transform('سارة')).toBe(isolateText('سارة'));
  });

  it('shows the isolated text in a template', () => {
    const fixture = TestBed.createComponent(NameHost);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('span').textContent).toBe(isolateText('Sara'));
  });
});
