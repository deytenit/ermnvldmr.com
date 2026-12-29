import { BaseError } from '@ermnvldmr/error';
import { useErrorEffect } from '@ermnvldmr/error/react';
import { PageContainer } from '@ermnvldmr/kits';
import { useSearchParams } from '@ermnvldmr/stl';
import {
  Button,
  Container,
  Header,
  HStack,
  Image,
  Paragraph,
  Select,
  Text,
  TextArea,
  useLogEffect,
  VStack,
} from '@ermnvldmr/ui';
import { toDataURL, toString } from 'qrcode';
import { useCallback, useEffect, useRef, useState } from 'react';

import { DownloadButton } from './DownloadButton';

import type { Format } from './DownloadButton';

const baseSize = 256;
const scales = [1, 2, 3, 4];
const rasterFormats = ['png', 'jpeg', 'webp'] as const;

/** Generated QR image and the source it represents. */
interface Preview {
  destination: string;
  src: string;
}

/** Details for the most recent failed export of the current selection. */
interface DownloadFailure {
  format: Format;
  message: string;
  cause?: unknown;
}

class QrExportError extends BaseError.named('QrExportError')<{ format: Format }> {}

/** Reports only committed export failures, keeping the original cause local. */
function DownloadError({ format, message, cause }: DownloadFailure) {
  useErrorEffect(
    true,
    () => new QrExportError('QR export failed', { cause, metadata: { format } })
  );
  return (
    <Text logNode="export-error" role="alert">
      {message}
    </Text>
  );
}

/** Starts a browser download, returning false if the requested encoding is unavailable. */
async function download(preview: Preview, scale: number, format: Format): Promise<boolean> {
  const size = baseSize * scale;
  // qrcode floors the result after converting the width to a module scale and back.
  const width = size + size * Number.EPSILON;
  const src =
    format === 'svg'
      ? preview.src
      : await toDataURL(preview.destination, { type: `image/${format}`, width });
  if (format !== 'svg' && !src.startsWith(`data:image/${format};`)) {
    return false;
  }

  const link = document.createElement('a');
  link.href = src;
  link.download = `qriosity${format === 'svg' ? '' : `-${scale}x`}.${format}`;
  link.click();
  return true;
}

/** Generates a QR code for a destination and exports it in the browser. */
export function QRiosity() {
  return (
    <PageContainer paddingY="medium" width="slim">
      <VStack align="stretch" gap={5} logNode="generator">
        <Generator />
      </VStack>
    </PageContainer>
  );
}

/** Keeps preview and export state together under the generator node. */
function Generator() {
  const [href, setHref] = useState('');
  const [scale, setScale] = useState(1);
  const [preview, setPreview] = useState({ destination: '', src: '' });
  const [failure, setFailure] = useState<DownloadFailure | null>(null);
  const attempt = useRef(0);
  const destination = href.trim();
  const currentPreview = preview.destination === destination ? preview : null;

  useLogEffect(Boolean(currentPreview?.src), { name: 'preview-ready', type: 'state' });

  const resetDownload = useCallback(() => {
    // A previous request may still fail after another export or a selection change.
    attempt.current += 1;
    setFailure(null);
  }, []);

  const changeDestination = (value: string): void => {
    resetDownload();
    setHref(value);
  };

  useSearchParams('href', (params) => changeDestination(params.href), { deleteOnAction: false });

  useEffect(() => {
    if (!destination) {
      return undefined;
    }

    let active = true;
    toString(destination, { type: 'svg' }).then(
      (svg) => {
        if (active) {
          setPreview({ destination, src: `data:image/svg+xml,${encodeURIComponent(svg)}` });
        }
      },
      () => {
        if (active) {
          setPreview({ destination, src: '' });
        }
      }
    );
    return () => {
      active = false;
    };
  }, [destination]);

  const startDownload = useCallback(
    (format: Format): void => {
      if (!currentPreview?.src) {
        return;
      }

      resetDownload();
      const id = attempt.current;
      download(currentPreview, scale, format).then(
        (supported) => {
          if (!supported && id === attempt.current) {
            setFailure({
              format,
              message: `${format.toUpperCase()} export is unavailable in this browser.`,
            });
          }
        },
        (cause: unknown) => {
          if (id === attempt.current) {
            setFailure({ format, cause, message: 'Could not export the QR code. Try again.' });
          }
        }
      );
    },
    [currentPreview, resetDownload, scale]
  );

  return (
    <>
      <VStack align="stretch" gap={2} logNode="introduction">
        <Header level={1} logNode="title" size="m" type="headline">
          QRiosity
        </Header>
        <Paragraph logNode="description" size="m" type="body">
          Create a scannable QR code.
        </Paragraph>
      </VStack>
      <Container
        bg="transparent"
        className="grid grid-cols-1 gap-5 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]"
        logNode="workspace"
      >
        <Container
          border
          as="section"
          className="sm:p-6"
          logNode="settings"
          padding={4}
          rounded="lg"
        >
          <VStack align="stretch" gap={2} logNode="fields">
            <Text bold as="label" htmlFor="qr-href" logNode="destination-label" type="title">
              Destination (href) or any text
            </Text>
            <TextArea
              autoCapitalize="none"
              id="qr-href"
              inputMode="url"
              logMeta={undefined}
              logNode="destination"
              name="href"
              placeholder="https://example.com"
              rows={4}
              spellCheck={false}
              value={href}
              onChange={(event) => changeDestination(event.currentTarget.value)}
            />
            <Button
              className="self-end"
              color="tertiary"
              href={
                destination
                  ? `/anchorer?${new URLSearchParams({ href: destination })}`
                  : '/anchorer'
              }
              logMeta={undefined}
              logNode="open-anchorer"
              size="s"
              variant="ghost"
            >
              Open in Anchorer
            </Button>
            <Container
              border
              as="section"
              className="mt-2"
              logNode="exports"
              padding={3}
              rounded="md"
            >
              <VStack align="stretch" gap={3} logNode="controls">
                <Header bold plain level={2} logNode="title" type="title">
                  Download
                </Header>
                <VStack align="stretch" as="section" gap={2} logNode="vector">
                  <Header bold plain level={3} logNode="title" type="label">
                    Vector
                  </Header>
                  <DownloadButton
                    format="svg"
                    isDisabled={!currentPreview?.src}
                    isRetry={failure?.format === 'svg'}
                    onDownload={startDownload}
                  />
                </VStack>
                <VStack align="stretch" as="section" gap={2} logNode="raster">
                  <Header bold plain level={3} logNode="title" type="label">
                    Raster
                  </Header>
                  <HStack align="center" gap={3} logNode="dimensions" wrap="wrap">
                    <Text as="label" htmlFor="qr-scale" logNode="label" type="label">
                      Size
                    </Text>
                    <Select
                      className="min-w-0 flex-1"
                      disabled={!currentPreview?.src}
                      id="qr-scale"
                      logMeta={undefined}
                      logNode="scale"
                      value={scale}
                      onChange={(event) => {
                        setScale(Number(event.currentTarget.value));
                        resetDownload();
                      }}
                    >
                      {scales.map((factor) => (
                        <option key={factor} value={factor}>
                          {factor}× ({baseSize * factor} px)
                        </option>
                      ))}
                    </Select>
                  </HStack>
                  <HStack gap={2} logNode="formats" wrap="wrap">
                    {rasterFormats.map((format) => (
                      <DownloadButton
                        key={format}
                        format={format}
                        isDisabled={!currentPreview?.src}
                        isRetry={failure?.format === format}
                        onDownload={startDownload}
                      />
                    ))}
                  </HStack>
                </VStack>
                {failure && <DownloadError {...failure} />}
              </VStack>
            </Container>
          </VStack>
        </Container>
        <Container
          border
          as="section"
          className="sm:p-6"
          logNode="preview"
          padding={4}
          rounded="lg"
        >
          <VStack align="stretch" className="h-full" gap={2} logNode="content">
            <Header bold plain level={2} logNode="title" type="title">
              QR code
            </Header>
            {currentPreview?.src ? (
              <Image
                alt="QR code for the destination"
                className="my-auto"
                logNode="image"
                ratio={1}
                src={currentPreview.src}
                width="100%"
              />
            ) : (
              <Text aria-live="polite" as="p" logNode="status">
                {!destination && 'Your QR code will appear here.'}
                {destination && !currentPreview && 'Generating QR code…'}
                {destination &&
                  currentPreview &&
                  'Could not generate a QR code. Try a shorter destination.'}
              </Text>
            )}
          </VStack>
        </Container>
      </Container>
    </>
  );
}
