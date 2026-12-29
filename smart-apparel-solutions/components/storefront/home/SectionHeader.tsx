"use client";

import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";

type Props = {
  eyebrow?: string;
  title: string;
  href?: string;
  viewAllLabel?: string;
};

export default function SectionHeader({
  eyebrow,
  title,
  href,
  viewAllLabel = "View all",
}: Props) {
  const { translate } = useLanguage();

  return (
    <div className="storefront-section-header">
      <div>
        {eyebrow ? <p className="eyebrow">{translate(eyebrow)}</p> : null}
        <h2>{translate(title)}</h2>
      </div>
      {href ? (
        <Link className="storefront-view-all" href={href}>
          {translate(viewAllLabel)}
          <ArrowRight size={16} aria-hidden="true" />
        </Link>
      ) : null}
    </div>
  );
}
