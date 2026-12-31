"use client";

import Image, { type ImageProps } from "next/image";
import { useState } from "react";
import { FALLBACK_IMAGE_URL } from "@/lib/image-url";

type Props = Omit<ImageProps, "src" | "onError"> & {
  src?: string | null;
  onImageError?: () => void;
};

export default function ManagedImage({ src, alt, onImageError, ...props }: Props) {
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const imageSource = src || FALLBACK_IMAGE_URL;
  const unoptimized = props.unoptimized ??
    (
      /\/storage\/v1\/object\/public\/website-images\//i.test(imageSource) ||
      /^(?:blob:|data:)|\.(?:gif|svg)(?:[?#]|$)/i.test(imageSource)
    );

  return (
    <Image
      {...props}
      unoptimized={unoptimized}
      src={failedSource === imageSource ? FALLBACK_IMAGE_URL : imageSource}
      alt={alt}
      onError={() => {
        if (imageSource !== FALLBACK_IMAGE_URL) {
          setFailedSource(imageSource);
          onImageError?.();
        }
      }}
    />
  );
}
