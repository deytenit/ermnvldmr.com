import { Snow } from '@ermnvldmr/kits';
import React from 'react';

/**
 * A separator that uses a rainbow gradient with a soft, dimmed upward ambient glow.
 * Glances at the bottom of the viewport to invite scrolling and visually bridge
 * the main page content and footer, placed behind page content (-z-10).
 *
 * @example
 * ```tsx
 * <RainbowSeparator />
 * ```
 */
export const RainbowSeparator = () => {
  return (
    <div className="relative w-full overflow-visible" role="separator">
      {/* Soft, dimmed upward ambient rainbow glow placed behind page content (-z-10) */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-24 inset-x-0 -z-10 h-28 bg-gradient-to-r from-spectrum-start/10 via-spectrum-warm/10 via-spectrum-middle/10 via-spectrum-cool/10 to-spectrum-end/10 opacity-60 blur-3xl dark:from-spectrum-start/15 dark:via-spectrum-warm/15 dark:via-spectrum-middle/15 dark:via-spectrum-cool/15 dark:to-spectrum-end/15"
      />
      {/* Primary rainbow line */}
      <div className="relative h-[4px] w-full bg-gradient-to-r from-spectrum-start via-spectrum-warm via-spectrum-middle via-spectrum-cool to-spectrum-end opacity-80" />
      {FLAGS.WINTER_THEME_ENABLED && <Snow />}
    </div>
  );
};
