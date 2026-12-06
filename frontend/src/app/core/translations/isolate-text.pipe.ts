import { Pipe, PipeTransform } from '@angular/core';

import { isolateText } from './isolate-text';

@Pipe({ name: 'isolateText' })
export class IsolateTextPipe implements PipeTransform {
  transform(text: string): string {
    return isolateText(text);
  }
}
