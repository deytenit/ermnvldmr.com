import { Button, useLog } from '@ermnvldmr/ui';
import { memo, useCallback, useMemo } from 'react';

import type { LogMeta } from '@ermnvldmr/ui';

/** Supported QR code export formats. */
export type Format = 'svg' | 'png' | 'jpeg' | 'webp';

/** A single download control for the current QR code selection. */
interface DownloadButtonProps {
  /** Format shown by this button. */
  format: Format;
  /** Whether this press retries the same failed export. */
  isRetry: boolean;
  /** True while no valid preview is available. */
  isDisabled: boolean;
  /** Starts the download and handles any failure. */
  onDownload: (format: Format) => void;
}

/** Preserves the format and node when retrying an export. */
export const DownloadButton = memo(function DownloadButton({
  format,
  isRetry,
  isDisabled,
  onDownload,
}: DownloadButtonProps) {
  const { logNode } = useLog('download');
  const handlePress = useCallback(() => {
    onDownload(format);
  }, [format, onDownload]);
  const logMeta = useMemo((): LogMeta => {
    if (isRetry) {
      return { name: 'retry', format };
    }
    return { format };
  }, [format, isRetry]);

  const vector = format === 'svg';
  return (
    <Button
      className={vector ? undefined : 'flex-1'}
      color={vector ? 'primary' : 'secondary'}
      isDisabled={isDisabled}
      logMeta={logMeta}
      logNode={logNode}
      size={vector ? 'l' : 's'}
      variant={vector ? 'solid' : 'outline'}
      onPress={handlePress}
    >
      {format.toUpperCase()}
    </Button>
  );
});
