"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import {
  ArrowLeft,
  Package,
  MapPin,
  CreditCard,
  Truck,
  CalendarDays,
} from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";
import { formatCurrency } from "@/lib/utils/helpers";
import { formatStatus, getStatusClass } from "@/lib/account/status";
import {
  getCurrentOrderStatusHistory,
  type OrderStatusHistoryEntry,
} from "@/lib/orders/current-status-history";

type OrderItem = {
  website_order_item_id?: string;
  item_name?: string;
  sku?: string;
  quantity?: number;
  unit_price?: number;
  line_total?: number;
  image_url?: string;
};

type OrderAddress = {
  full_name?: string;
  phone?: string;
  line1?: string;
  line2?: string;
  city?: string;
  state?: string;
  postal_code?: string;
  country?: string;
};

type OrderRecord = {
  website_order_id?: string;
  order_number?: string;
  reference?: string;
  status?: string;
  tracking_number?: string | null;
  currency?: string;
  subtotal?: number;
  discount?: number;
  tax?: number;
  total?: number;
  shipping_address?: OrderAddress;
  payment_method?: string;
  payment_status?: string;
  delivery_method?: string;
  coupon_code?: string | null;
  created_at?: string;
  website_order_items?: OrderItem[];
};

const formatDate = (value?: string, language: string = "en") => {
  if (!value) return "Not available";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "Not available";

  const locale =
    language === "si"
      ? "si-LK"
      : language === "ta"
        ? "ta-LK"
        : "en-LK";

  return new Intl.DateTimeFormat(locale, {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Colombo",
  }).format(date);
};

const formatLabel = (value?: string) => {
  if (!value) return "Not available";

  return value
    .replace(/[_-]/g, " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
};

const statusDescriptions: Record<string, string> = {
  pending: "Your order has been received and is awaiting processing.",
  processing: "Your order is being prepared by our team.",
  shipped: "Your order has been dispatched and is on its way.",
  delivered: "Your order has been successfully delivered.",
  completed: "Your order has been completed.",
  cancelled: "This order has been cancelled.",
};

export default function OrderDetailPage() {
  const { id } = useParams<{ id: string }>();
  const { language, translate } = useLanguage();

  const [order, setOrder] = useState<OrderRecord | null>(null);
  const [history, setHistory] = useState<OrderStatusHistoryEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    Promise.all([
      customerService.getOrderDetail(id),
      customerService.getOrderHistory(id),
    ])
      .then(([orderResult, historyResult]) => {
        if (!orderResult.success || !Array.isArray(orderResult.data)) {
          throw new Error(orderResult.message || "Unable to load this order.");
        }

        if (!historyResult.success || !Array.isArray(historyResult.data)) {
          throw new Error(
            historyResult.message || "Unable to load tracking history.",
          );
        }

        if (active) {
          setOrder(
            (orderResult.data[0] as OrderRecord | undefined) ?? null,
          );
          setHistory(historyResult.data as OrderStatusHistoryEntry[]);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load this order.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [id]);

  const currency = order?.currency || "LKR";
  const address = order?.shipping_address;
  const items = order?.website_order_items ?? [];
  const currentHistory = getCurrentOrderStatusHistory(
    history,
    order?.status,
  );
  const trackingNumber = order?.tracking_number?.trim();

  const reference =
    order?.order_number || order?.reference || id;

  const status = String(order?.status || "pending").toLowerCase();
  const statusClass = getStatusClass(status);

  return (
    <AccountPanel
      title={translate("Order details")}
      description={translate("View your order information and delivery progress.")}
    >
      <Link
        href="/account/orders"
        className="order-back-link"
      >
        <ArrowLeft size={17} />
        {translate("Back to My Orders")}
      </Link>

      {isLoading && (
        <p role="status">{translate("Loading order details...")}</p>
      )}

      {error && (
        <p className="form-feedback form-error" role="alert">
          {translate(error)}
        </p>
      )}

      {!isLoading && !error && !order && (
        <div className="empty-state">
          <h2>{translate("Order not found")}</h2>
          <Link href="/account/orders">
            {translate("Back to My Orders")}
          </Link>
        </div>
      )}

      {order && (
        <div className="order-detail-layout">

          {/* Order summary */}
          <section className="account-card order-details-card">
            <div className="order-details-header">
              <div>
                <span className="order-section-label">
                  {translate("ORDER REFERENCE")}
                </span>
                <h2>{reference}</h2>
                <p>
                  <CalendarDays size={15} />
                  {translate(formatDate(order.created_at, language))}
                </p>
              </div>

              <span className={`status-pill quotation-status ${statusClass}`}>
                {translate(formatStatus(status))}
              </span>
            </div>

            <div className="order-status-explanation">
              <strong>{translate("Order status")}</strong>
              <p>
                {translate(
                  statusDescriptions[status] ||
                    "Your order status has been updated. Check the tracking history for more information.",
                )}
              </p>
            </div>

            {/* Ordered products */}
            <div className="order-detail-section">
              <h3>
                {translate("Ordered items")} ({items.length})
              </h3>

              {items.length ? (
                <div className="order-items-list">
                  {items.map((item, index) => (
                    <div
                      className="order-item"
                      key={
                        item.website_order_item_id ||
                        `${item.sku}-${index}`
                      }
                    >
                      <div className="order-item-image">
                        {item.image_url ? (
                          <img
                            src={item.image_url}
                            alt={item.item_name || "Product"}
                          />
                        ) : (
                          <Package size={25} />
                        )}
                      </div>

                      <div className="order-item-info">
                        <strong>{item.item_name || "Product"}</strong>
                        {item.sku && <small>SKU: {item.sku}</small>}
                        <span>
                          {translate("Quantity")}: {item.quantity ?? 0}
                        </span>
                      </div>

                      <div className="order-item-price">
                        <strong>
                          {formatCurrency(Number(item.line_total ?? 0), currency, language)}
                        </strong>
                        <small>
                          {formatCurrency(Number(item.unit_price ?? 0), currency, language)} {translate("each")}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p>{translate("No product information available.")}</p>
              )}
            </div>

            {/* Price breakdown */}
            <div className="order-detail-section">
              <h3>{translate("Price breakdown")}</h3>

              <div className="order-price-row">
                <span>{translate("Subtotal")}</span>
                <strong>{formatCurrency(Number(order.subtotal ?? 0), currency, language)}</strong>
              </div>

              <div className="order-price-row">
                <span>{translate("Discount")}</span>
                <strong>
                  -{formatCurrency(Number(order.discount ?? 0), currency, language)}
                </strong>
              </div>

              {order.tax !== undefined && Number(order.tax) > 0 && (
                <div className="order-price-row">
                  <span>{translate("Tax")}</span>
                  <strong>{formatCurrency(Number(order.tax ?? 0), currency, language)}</strong>
                </div>
              )}

              {order.coupon_code && (
                <div className="order-coupon">
                  {translate("Coupon applied")}: {order.coupon_code}
                </div>
              )}

              <div className="order-price-total">
                <span>{translate("Grand total")}</span>
                <strong>{formatCurrency(Number(order.total ?? 0), currency, language)}</strong>
              </div>
            </div>
          </section>

          {/* Delivery and payment */}
          <div className="order-detail-sidebar">
              {/* Tracking history */}
          <section className="account-card order-history-section">
            <h3>{translate("Tracking history")}</h3>

            {currentHistory.length ? (
              <ol className="order-history">
                {currentHistory.map((entry, index) => (
                  <li
                    className="order-history-item"
                    key={entry.history_id || index}
                  >
                    <div className="order-history-content">
                      <strong>{translate(formatLabel(entry.status))}</strong>

                      {entry.message && <p>{translate(entry.message)}</p>}

                      {entry.created_at && (
                        <time>
                          {translate(formatDate(entry.created_at, language))}
                        </time>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            ) : (
              <p>
                {translate("No tracking updates have been added to this order.")}
              </p>
            )}
          </section>


            <section className="account-card order-info-card">
              <h3>
                <Truck size={18} />
                {translate("Delivery information")}
              </h3>

              <div className="order-info-row">
                <span>{translate("Delivery method")}</span>
                <strong>{translate(formatLabel(order.delivery_method))}</strong>
              </div>

              {trackingNumber && (
                <div className="order-info-row">
                  <span>{translate("Courier tracking number")}</span>
                  <strong>{trackingNumber}</strong>
                </div>
              )}

              {order.delivery_method === "delivery" && (
                <div className="order-address">
                  <MapPin size={17} />
                  <div>
                    <strong>{address?.full_name}</strong>
                    <p>
                      {[
                        address?.line1,
                        address?.line2,
                        address?.city,
                        address?.state,
                        address?.postal_code,
                        address?.country,
                      ]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {address?.phone && (
                      <p>{translate("Phone")}: {address.phone}</p>
                    )}
                  </div>
                </div>
              )}

              {order.delivery_method === "pickup" && (
                <p>
                  {translate("Store pickup selected. Please contact the store")}
                  {" "}
                  {translate("for pickup location and collection arrangements.")}
                </p>
              )}
            </section>

            <section className="account-card order-info-card">
              <h3>
                <CreditCard size={18} />
                {translate("Payment information")}
              </h3>

              <div className="order-info-row">
                <span>{translate("Payment method")}</span>
                <strong>{translate(formatLabel(order.payment_method))}</strong>
              </div>

              <div className="order-info-row">
                <span>{translate("Payment status")}</span>
                <strong className={`payment-status ${String(order.payment_status || "").toLowerCase()}`}>
                  {translate(formatLabel(order.payment_status))}
                </strong>
              </div>
            </section>
          </div>
        </div>
      )}
    </AccountPanel>
  );
}
