"use client";

import Link from "next/link";
import { ArrowUpRight, Heart, Package, Settings, UserRound } from "lucide-react";
import { useEffect, useState } from "react";
import AccountPanel from "@/components/account/AccountPanel";
import { useAuth } from "@/hooks/useAuth";
import { useWishlist } from "@/hooks/useWishlist";
import { fetchProducts } from "@/lib/api/catalog";
import { formatCurrency } from "@/lib/utils/helpers";
import ManagedImage from "@/components/ui/ManagedImage";
import type { Product } from "@/types";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";
import { AccountGreeting } from "@/components/account/AccountGreeting";

export default function DashboardPage() {
  const { translate, language } = useLanguage();
  const { user } = useAuth();
  const { wishlist } = useWishlist();

  const [products, setProducts] = useState<Product[]>([]);
  const [productError, setProductError] = useState("");
  const [orders, setOrders] = useState<Record<string, unknown>[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [ordersError, setOrdersError] = useState("");

  useEffect(() => {
    let active = true;

    fetchProducts()
      .then((items) => {
        if (active) setProducts(items);
      })
      .catch(() => {
        if (active) {
          setProductError("Unable to load current product details.");
        }
      });

    return () => {
      active = false;
    };
  }, []);

  const savedProducts = products.filter((product) =>
    wishlist.includes(product.id),
  );

  const getOrderStatus = (order: Record<string, unknown>) =>
    String(order.status ?? "Pending");

  const formatOrderStatus = (status: string) =>
    status.replace(/[_-]/g, " ").replace(/\b\w/g, (char) =>
      char.toUpperCase(),
    );

  const activeOrders = orders.filter((order) => {
    const status = getOrderStatus(order)
      .toLowerCase()
      .replace(/[_\s-]+/g, " ");

    return ![
      "completed",
      "delivered",
      "cancelled",
      "canceled",
      "rejected",
    ].includes(status);
  });

  const recentOrders = [...orders]
    .sort(
      (a, b) =>
        new Date(String(b.created_at ?? 0)).getTime() -
        new Date(String(a.created_at ?? 0)).getTime(),
    )
    .slice(0, 3);

  const firstName = user?.name.split(" ")[0] ?? "there";

  useEffect(() => {
    let active = true;

    customerService
      .getOrders()
      .then((result) => {
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unable to load your orders.");
        }

        if (active) {
          setOrders(result.data);
        }
      })
      .catch((loadError: unknown) => {
        if (active) {
          setOrdersError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load your orders.",
          );
        }
      })
      .finally(() => {
        if (active) setOrdersLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  return (
    <AccountPanel
      title={<AccountGreeting firstName={firstName} />}
      description={translate(
        "Here is what is happening with your workshop account today.",
      )}
    >
      <div className="account-welcome">
        <div>
          <span className="welcome-kicker">
            {translate("Your workshop, at a glance")}
          </span>

          <h2>{translate("Ready for your next upgrade?")}</h2>

          <p>
            {translate(
              "Keep your shortlist close and stay on top of every quotation.",
            )}
          </p>
        </div>

        <Link href="/products" className="btn btn-white">
          {translate("Browse catalogue")}
          <ArrowUpRight size={17} aria-hidden />
        </Link>
      </div>

      <div className="account-stat-grid">
        <div className="account-stat-card">
          <span className="stat-icon blue" aria-hidden>
            <Package size={19} />
          </span>

          <strong>
            {ordersLoading || ordersError ? "—" : activeOrders.length}
          </strong>

          <span>{translate("Active orders")}</span>

          <small>
            {ordersError
              ? translate("Unable to load orders")
              : ordersLoading
                ? translate("Loading orders...")
                : `${activeOrders.length} ${translate("currently active")}`}
          </small>
        </div>

        <div className="account-stat-card">
          <span className="stat-icon pink" aria-hidden>
            <Heart size={19} />
          </span>

          <strong>{wishlist.length}</strong>

          <span>{translate("Wishlist items")}</span>

          <small>{translate("Saved machines & parts")}</small>
        </div>

        <div className="account-stat-card">
          <span className="stat-icon green" aria-hidden>
            <UserRound size={19} />
          </span>

          <strong>{translate("Active")}</strong>

          <span>{translate("Account status")}</span>

          <small>{translate("Verified customer account")}</small>
        </div>
      </div>

      <div className="account-section-grid">
        <section className="account-card">
          <div className="account-section-heading">
            <div>
              <p className="eyebrow">{translate("Latest activity")}</p>
              <h2>{translate("Recent orders")}</h2>
            </div>

            <Link href="/account/orders">
              {translate("View all")} <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>

          {ordersLoading ? (
            <div className="compact-empty" role="status">
              <p>{translate("Loading your recent orders...")}</p>
            </div>
          ) : ordersError ? (
            <div className="compact-empty" role="alert">
              <Package size={22} aria-hidden />
              <p>
                {translate(
                  "We couldn't load your recent orders. Please try again later.",
                )}
              </p>
            </div>
          ) : recentOrders.length > 0 ? (
            <div className="mini-product-list">
              {recentOrders.map((order) => {
                const id = String(
                  order.website_order_id ??
                    order.order_id ??
                    order.id ??
                    "",
                );

                const reference = String(
                  order.order_reference ?? order.reference ?? id,
                );

                const status = getOrderStatus(order);

                return (
                  <Link
                    href={`/account/orders/${encodeURIComponent(id)}`}
                    key={id}
                  >
                    <span className="stat-icon blue">
                      <Package size={19} />
                    </span>

                    <span>
                      <strong>
                        {translate("Order")} #{reference}
                      </strong>

                      <small>
                        {order.created_at
                          ? new Date(
                              String(order.created_at),
                            ).toLocaleDateString(
                              language === "si"
                                ? "si-LK"
                                : language === "ta"
                                  ? "ta-LK"
                                  : "en-LK",
                            )
                          : translate("Date unavailable")}
                        {" · "}
                        {translate(formatOrderStatus(status))}
                      </small>
                    </span>

                    <ArrowUpRight size={15} aria-hidden />
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="compact-empty" role="status">
              <Package size={22} aria-hidden />

              <p>{translate("You haven't placed any orders yet.")}</p>

              <Link href="/products">
                {translate("Browse products")}
              </Link>
            </div>
          )}
        </section>

        <section className="account-card">
          <div className="account-section-heading">
            <div>
              <p className="eyebrow">{translate("Your shortlist")}</p>
              <h2>{translate("Recently saved")}</h2>
            </div>

            <Link href="/account/wishlist">
              {translate("View all")} <ArrowUpRight size={15} aria-hidden />
            </Link>
          </div>

          {productError ? (
            <div className="compact-empty" role="alert">
              <p>{translate(productError)}</p>
            </div>
          ) : savedProducts.length ? (
            <div className="mini-product-list">
              {savedProducts.slice(0, 3).map((product) => (
                <Link href={`/products/${product.slug}`} key={product.id}>
                  <ManagedImage
                    src={product.images[0]}
                    alt=""
                    width={54}
                    height={54}
                  />

                  <span>
                    <strong>{product.name}</strong>
                    <small>
                      {formatCurrency(product.price, "LKR", language)}
                    </small>
                  </span>

                  <ArrowUpRight size={15} aria-hidden />
                </Link>
              ))}
            </div>
          ) : (
            <div className="compact-empty">
              <Heart size={22} aria-hidden />

              <p>
                {translate("Your wishlist is ready for its first machine.")}
              </p>

              <Link href="/products">
                {translate("Explore products")}
              </Link>
            </div>
          )}
        </section>
      </div>

      <section
        className="quick-actions"
        aria-label={translate("Quick actions")}
      >
        <Link href="/account/profile">
          <UserRound size={21} aria-hidden />

          <span>
            <strong>{translate("Update profile")}</strong>
            <small>
              {translate("Keep your contact details current")}
            </small>
          </span>

          <ArrowUpRight size={16} aria-hidden />
        </Link>

        <Link href="/account/wishlist">
          <Heart size={21} aria-hidden />

          <span>
            <strong>{translate("Review wishlist")}</strong>
            <small>
              {wishlist.length
                ? `${wishlist.length} ${translate("saved products")}`
                : translate("Save products to compare")}
            </small>
          </span>

          <ArrowUpRight size={16} aria-hidden />
        </Link>

        <Link href="/account/settings">
          <Settings size={21} aria-hidden />

          <span>
            <strong>{translate("Account settings")}</strong>
            <small>
              {translate("Manage preferences and security")}
            </small>
          </span>

          <ArrowUpRight size={16} aria-hidden />
        </Link>
      </section>
    </AccountPanel>
  );
}
