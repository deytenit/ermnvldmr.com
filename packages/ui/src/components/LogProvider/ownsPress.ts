import type { SyntheticEvent } from 'react';

const controls =
  'button, a, input, textarea, select, label, [role="button"], [role="link"], [role="switch"]';

/**
 * A descendant control owns its activation, even when its label was the click target.
 * The native event path survives DOM updates made by a child's callback.
 * @example
 * if (ownsPress(event)) record('press');
 */
export function ownsPress(event: SyntheticEvent<Element>): boolean {
  for (const target of event.nativeEvent.composedPath()) {
    if (target === event.currentTarget) {
      return true;
    }
    if (target instanceof Element && target.matches(controls)) {
      return false;
    }
  }
  return false;
}
