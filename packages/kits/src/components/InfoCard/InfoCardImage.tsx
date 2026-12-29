import { Header, Image, Text, VStack } from '@ermnvldmr/ui';
import React from 'react';

import type { InfoCardImageProps } from './types';

/**
 * Image overlay sub-component for InfoCard.
 *
 * @example
 * ```tsx
 * <InfoCard.Image alt="Image" src="image.jpg" />
 * ```
 */
export function InfoCardImage({
  src,
  alt,
  overlayTitle,
  overlayDescription,
  className,
}: InfoCardImageProps): React.JSX.Element {
  const hasOverlay = Boolean(overlayTitle ?? overlayDescription);

  return (
    <div className={`relative h-full w-full ${className ?? ''}`}>
      <Image
        alt={alt}
        className="h-full w-full object-cover"
        height="100%"
        logNode="image"
        ratio="auto"
        src={src}
      />
      {hasOverlay && (
        <VStack
          align="stretch"
          className="absolute inset-0 bg-linear-to-t from-image-scrim/80 via-image-scrim/40 to-transparent p-6 text-on-image"
          justify="end"
          logNode="overlay"
        >
          <VStack gap={1} logNode="caption">
            {overlayTitle && (
              <Header color="inherit" level={3} logNode="title">
                {overlayTitle}
              </Header>
            )}
            {overlayDescription && (
              <Text className="text-on-image/90" logNode="description" size="s">
                {overlayDescription}
              </Text>
            )}
          </VStack>
        </VStack>
      )}
    </div>
  );
}
