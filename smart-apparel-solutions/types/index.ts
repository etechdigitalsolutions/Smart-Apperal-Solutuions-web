// Application-wide TypeScript types

export interface User {
  id: string;
  name: string;
  email: string;
  role: "customer" | "admin";
  avatar?: string;
  createdAt: string;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  comparePrice?: number;
  images: string[];
  promotionalCardImage?: string | null;
  promotionalCardImageAlt?: string | null;
  promotionalCardImageLink?: string | null;
  featuredCardImageId?: string | null;
  category: string;
  condition: "brand_new" | "used";
  tags: string[];
  brand: string;
  modelCode: string;
  badges: string[];
  specs: Record<string, string>;
  stockStatus: "in_stock" | "out_of_stock" | "pre_order";
  stock: number;
  sku: string;
  createdAt: string;
}

export interface PublicInstallmentTier {
  months: number;
  discount_percent: number;
  discount_amount: number;
  net_total: number;
  down_payment: number;
  financed_amount: number;
  monthly_amount: number;
}

export interface PublicInstallmentProduct {
  item_id: string;
  item_code: string;
  name: string;
  category_name: string | null;
  image_url: string | null;
  available_qty: number;
  retail_price: number;
  max_months: number;
  min_down_payment_percent: number;
  display_order: number;
  tiers: PublicInstallmentTier[];
}

export interface Brand {
  id: string;
  name: string;
  slug: string;
  logo?: string;
  description?: string;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  parentSlug?: string;
  children?: Category[];
  image?: string;
  description?: string;
}

export interface CartItem {
  productId: string;
  product: Product;
  quantity: number;
  size?: string;
  color?: string;
}

export interface Order {
  id: string;
  userId: string;
  items: CartItem[];
  total: number;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  shippingAddress: Address;
  createdAt: string;
}


export interface TrackingOrder {
  reference: string;
  customerName: string;
  email: string;
  phone: string;
  items: CartItem[];
  subtotal: number;
  promoCode?: string;
  discount: number;
  total: number;
  status: "pending" | "processing" | "shipped" | "delivered" | "cancelled";
  delivery: "ship" | "pickup";
  createdAt: string;
  trackingNumber?: string;
  trackingMessage: string;
}



export interface Address {
  fullName: string;
  line1: string;
  line2?: string;
  city: string;
  state: string;
  postalCode: string;
  country: string;
  phone: string;
}

export interface BlogPost {
  id: string;
  title: string;
  slug: string;
  excerpt: string;
  content: string;
  coverImage: string;
  author: string;
  publishedAt: string;
  tags: string[];
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface PaginatedResponse<T> extends ApiResponse<T[]> {
  total: number;
  page: number;
  perPage: number;
  totalPages: number;
}

export interface Inquiry {
  id: string;
  reference: string;
  type: "Service & Repair" | "General" | "Quotation";
  name: string;
  email: string;
  phone: string;
  message: string;
  status: "Pending" | "In Progress" | "Completed" | "Rejected";
  images: string[];
  userId?: string;
  createdAt: string;
}

export interface Quotation {
  id: string;
  reference: string;
  name: string;
  email: string;
  phone: string;
  items: { productId: string; name: string; quantity: number; price: number }[];
  notes: string;
  status: "Pending" | "In Progress" | "Completed" | "Rejected";
  userId?: string;
  createdAt: string;
}
