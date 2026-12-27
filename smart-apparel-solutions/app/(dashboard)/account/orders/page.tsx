
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Package } from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";
import { formatStatus, getStatusClass } from "@/lib/account/status";

type CustomerOrder = Record<string, unknown>;

export default function OrdersPage() {
  const { translate, language } = useLanguage();

  const [orders, setOrders] = useState<CustomerOrder[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let active = true;

    customerService
      .getOrders()
      .then((result) => {
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unable to load your orders.");
        }

        if (active) setOrders(result.data);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load your orders.",
          );
        }
      })
      .finally(() => {
        if (active) setIsLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const dateLocale =
    language === "si"
      ? "si-LK"
      : language === "ta"
        ? "ta-LK"
        : "en-LK";

  return (
    <AccountPanel
      title={translate("My orders")}
      description={translate(
        "Track quotations, deliveries and your complete order history.",
      )}
    >
      {isLoading ? (
        <p role="status">{translate("Loading your orders...")}</p>
      ) : null}

      {error ? (
        <p className="form-feedback form-error" role="alert">
          {translate(error)}
        </p>
      ) : null}

      {!isLoading && !error && !orders.length ? (
        <div className="empty-state" role="status">
          <h2>{translate("No orders yet")}</h2>

          <p>
            {translate(
              "Orders placed from your customer account will appear here.",
            )}
          </p>

          <Link href="/products" className="btn btn-primary">
            {translate("Browse equipment")}
          </Link>
        </div>
      ) : null}

      {!isLoading && !error && orders.length ? (
        <div className="orders-list">
          {orders.map((order) => {
            const id = String(
              order.website_order_id ?? order.order_id ?? order.id ?? "",
            );

            const reference = String(
              order.order_reference ?? order.reference ?? id,
            );

            // Shorten UUIDs for display, but retain the full ID for navigation.
            const displayReference =
              reference.length > 20 && reference.includes("-")
                ? reference.slice(0, 8).toUpperCase()
                : reference;

            const statusValue = String(order.status ?? "Processing");
            const status = formatStatus(statusValue);
            const statusClass = getStatusClass(statusValue);
            const createdAt = String(order.created_at ?? "");

            return (
              <article key={id} className="order-card">
                <div className="order-card-icon">
                  <Package size={21} />
                </div>

                <div className="order-card-main">
                  <div className="order-card-top">
                    <h2>
                      {translate("Order")} #{displayReference}
                    </h2>

                    <span className={`status-pill quotation-status ${statusClass}`}>
                      {translate(status)}
                    </span>
                  </div>

                  <p>
                    {createdAt
                      ? `${translate("Placed on")} ${new Date(
                          createdAt,
                        ).toLocaleDateString(dateLocale)}`
                      : translate("Date unavailable")}
                  </p>

                  {/* Product names will be added after checking the API response. */}
                </div>

                <div className="order-total">
                  {/* Order total will be added after checking the API response. */}
                  <Link
                    href={`/account/orders/${encodeURIComponent(id)}`}
                    className="btn btn-outline order-view-button"
                  >
                    {translate("View order")}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      ) : null}
    </AccountPanel>
  );
}
