import React from 'react';

import { SnowCover } from './SnowCover';

const snowfall = `
  @keyframes rb-snow-fall {
    from { transform: translate3d(-12px, -12px, 0); }
    15%  { transform: translate3d(9px, 15vh, 0); }
    22%  { transform: translate3d(14px, 22vh, 0); }
    30%  { transform: translate3d(11px, 30vh, 0); }
    49%  { transform: translate3d(-11px, 49vh, 0); }
    56%  { transform: translate3d(-14px, 56vh, 0); }
    65%  { transform: translate3d(-8px, 65vh, 0); }
    83%  { transform: translate3d(14px, 83vh, 0); }
    90%  { transform: translate3d(16px, 90vh, 0); }
    to   { transform: translate3d(7px, 100vh, 0); }
  }
  .rb-snow > span {
    position: absolute;
    aspect-ratio: 1;
    border-radius: 50%;
    background: currentColor;
    box-shadow: 0 0 3px #80b0df40, inset 0 1px 2px #fff;
    animation: rb-snow-fall linear infinite;
  }
  @media (max-width: 640px) {
    .rb-snow > span:nth-child(n + 23) { display: none; }
  }
`;

/**
 * Adds snowfall above the top edge of its positioned parent.
 *
 * @example
 * <div className="relative"><Snow /></div>
 */
export function Snow() {
  return (
    <>
      {/* Clip the fixed layer at the parent’s top edge, even on pages taller than the viewport. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-full -z-10 motion-reduce:hidden"
        style={{ clipPath: 'inset(calc(-infinity * 1px) 0 0)' }}
      >
        <style>{snowfall}</style>
        <div className="rb-snow fixed inset-0 overflow-hidden text-[#679bca] dark:text-white">
          {Array.from({ length: 56 }, (_, index) => {
            // Stagger the flakes deterministically so the first frame survives hydration.
            const size = 2 + ((index * 7) % 5);
            const duration = 20 - size + (index % 7);
            const delay = (-((index * 37) % 101) * duration) / 100;

            return (
              <span
                key={index}
                style={{
                  left: `${(index * 61) % 101}%`,
                  width: size,
                  opacity: (13 + (index % 4) * 5) / 100,
                  animationDuration: `${duration}s`,
                  animationDelay: `${delay}s`,
                }}
              />
            );
          })}
        </div>
      </div>
      <SnowCover />
    </>
  );
}
