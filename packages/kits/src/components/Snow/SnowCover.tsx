import React, { useId } from 'react';

/**
 * A repeating bank of snow that keeps its shape on narrow and wide edges.
 *
 * @example
 * <div className="relative"><SnowCover /></div>
 */
export function SnowCover() {
  const patternId = useId();

  return (
    <svg
      aria-hidden="true"
      className="pointer-events-none absolute inset-x-0 bottom-full w-full translate-y-px dark:opacity-85"
      focusable="false"
      height="20"
    >
      <defs>
        <pattern height="20" id={patternId} patternUnits="userSpaceOnUse" width="640">
          <path
            d="M-2 12 H0 C24 12 38 6 54 8 Q61 4 74 7 C101 3 114 14 150 14
               S186 9 207 11 Q220 8 232 11 C248 10 254 3 276 4 Q296 1 314 8
               C344 15 355 10 378 13 S424 15 447 12 Q454 9 466 11
               C486 8 506 12 526 9 Q541 4 556 7 C575 6 605 12 640 12 H642 V20 H-2Z"
            fill="white"
            stroke="#bfd9ef"
          />
          <path
            d="M0 15 C30 17 42 11 80 13 S120 17 161 17 Q196 14 232 15
               C263 15 268 6 307 12 S379 18 419 16 S476 11 512 14
               Q533 15 551 12 C578 10 606 14 640 15 V20 H0Z"
            fill="#d8eafa"
          />
        </pattern>
      </defs>
      <rect fill={`url(#${patternId})`} height="100%" width="100%" />
    </svg>
  );
}
