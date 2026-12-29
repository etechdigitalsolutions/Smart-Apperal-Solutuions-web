"use client";

import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import ManagedImage from "@/components/ui/ManagedImage";

type Props = {
  number: string;
  title: string;
  detail: string;
  href?: string;
  image?: string;
  icon: LucideIcon;
};

export default function FindFitCard({
  number,
  title,
  detail,
  href = "/products",
  image,
  icon: Icon,
}: Props) {
  const { translate } = useLanguage();

  return (
    <Link href={href} className="find-fit-card">
      <span className="find-fit-card-number">{number}</span>
      <span className="find-fit-card-media">
        {image ? (
          <ManagedImage
            src={image}
            alt=""
            fill
            sizes="(max-width: 640px) 46vw, (max-width: 1100px) 22vw, 290px"
          />
        ) : (
          <Icon size={38} strokeWidth={1.4} aria-hidden="true" />
        )}
      </span>
      <span className="find-fit-card-copy">
        <strong>{translate(title)}</strong>
        <small>{translate(detail)}</small>
      </span>
    </Link>
  );
}
