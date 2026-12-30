export type NavChild = {
  label: string;
  slug: string;
  href?: string;
  image?: string;
};

export type NavItem = {
  label: string;
  slug: string;
  href?: string;
  image?: string;
  children?: NavChild[];
};
export const navigation: NavItem[] = [
  {
    label: "Equipment",
    slug: "equipment",
    href: "/products",
    children: [
      { label: "Sewing Machines", slug: "sewing-machines", href: "/products?category=sewing-machines" },
      { label: "Cutting", slug: "cutting", href: "/products?category=cutting" },
      { label: "Ironing & Finishing", slug: "ironing-finishing", href: "/products?category=ironing-finishing" },
      { label: "Embroidery", slug: "embroidery", href: "/products?category=embroidery" },
      { label: "Home Appliances", slug: "home-appliances", href: "/products?category=home-appliances" },
    ],
  },
  {
    label: "Parts & Supplies",
    slug: "parts-supplies",
    href: "/products?category=spare-parts",
    children: [
      { label: "Spare Parts", slug: "spare-parts", href: "/products?category=spare-parts" },
      { label: "Needles", slug: "needles", href: "/products?category=needles" },
      { label: "Accessories", slug: "accessories", href: "/products?category=accessories" },
    ],
  },
  {
    label: "Installments",
    slug: "installments",
    href: "/installments",
  },
  {
    label: "මහමු (Mahamu)",
    slug: "mahamu",
    href: "/mahamu",
  },
 
{
  label: "Services & Support",
  slug: "services-support",
  href: "/services-repair",
  children: [
    { label: "Services & Repair", slug: "services-repair", href: "/services-repair" },
    { label: "Track Order", slug: "track-order", href: "/track-order" },
    { label: "Apply for Credit Account", slug: "apply-for-credit-account", href: "/account/credit-application" },
    { label: "Get a Quotation", slug: "get-quotation", href: "/quotations" },
  ],
},

  {
    label: "Company",
    slug: "company",
    href: "/contact",
    children: [
      { label: "News / Blog", slug: "blog", href: "/blog" },
      { label: "Contact", slug: "contact", href: "/contact" },
    ],
  },
];
