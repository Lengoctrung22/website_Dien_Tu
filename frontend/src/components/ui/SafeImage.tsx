'use client';

import { useState } from 'react';
import Image, { type ImageProps } from 'next/image';
import {
  DEFAULT_PRODUCT_IMAGE,
  normalizeImageUrl,
  shouldUnoptimizeImage,
} from '@/lib/utils';

export interface SafeImageProps extends Omit<ImageProps, 'src'> {
  src?: string | null;
  fallbackSrc?: string;
}

export function SafeImage({
  src,
  fallbackSrc = DEFAULT_PRODUCT_IMAGE,
  alt,
  unoptimized,
  onError,
  ...rest
}: SafeImageProps) {
  const normalized = normalizeImageUrl(src, fallbackSrc);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const resolvedSrc = failedSrc === normalized ? fallbackSrc : normalized;
  const resolvedUnoptimized = unoptimized ?? shouldUnoptimizeImage(resolvedSrc);

  return (
    <Image
      {...rest}
      src={resolvedSrc}
      alt={alt}
      unoptimized={resolvedUnoptimized}
      onError={(e) => {
        if (failedSrc !== normalized && resolvedSrc !== fallbackSrc) {
          setFailedSrc(normalized);
        }
        onError?.(e);
      }}
    />
  );
}

export default SafeImage;
