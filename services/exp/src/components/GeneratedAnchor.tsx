import type { AnchorHTMLAttributes } from 'react';

/** A validated destination and its native browser attributes. */
export interface GeneratedLink {
  text: string;
  destination: string;
  attributes: AnchorHTMLAttributes<HTMLAnchorElement> & { attributionsrc?: string };
}

/** Preview the submitted attributes without rewriting URLs or choosing a target for the user. */
export function GeneratedAnchor({ attributes, text }: GeneratedLink) {
  return (
    <a {...attributes} className="break-all text-[var(--rb-ring)] underline underline-offset-4">
      {text}
    </a>
  );
}
