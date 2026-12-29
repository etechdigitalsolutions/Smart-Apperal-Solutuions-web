"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Heart, ShoppingBag, Trash2 } from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { useWishlist } from "@/hooks/useWishlist";
import { useCart } from "@/hooks/useCart";
import { fetchProducts } from "@/lib/api/catalog";
import { formatCurrency } from "@/lib/utils/helpers";
import type { Product } from "@/types";
import ManagedImage from "@/components/ui/ManagedImage";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

export default function WishlistPage() {
  const { translate, language } = useLanguage();
  const { showToast } = useToast();
  const { wishlist, remove, error: wishlistError } = useWishlist();
  const { addItem } = useCart();
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState("");

  const handleAddToCart = (product: Product) => {
    const added = addItem({
      productId: product.id,
      product,
      quantity: 1,
    });
    showToast(
      translate(
        added
          ? "Item added to cart"
          : "Unable to add item to cart. Please try again.",
      ),
      added ? "success" : "error",
    );
  };

  async function handleRemoveFromWishlist(product: Product) {
    const removed = await remove(product.id);
    showToast(
      translate(
        removed
          ? "Item removed from wishlist"
          : "Unable to update wishlist. Please try again.",
      ),
      removed ? "success" : "error",
    );
  }

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((items) => { if (active) setProducts(items); })
      .catch(() => { if (active) setError("Unable to load current product details."); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  const savedProducts = products.filter((product) => wishlist.includes(product.id));
  return <AccountPanel title={translate("My wishlist")} description={translate("Your carefully selected shortlist for the next workshop upgrade.")}>
    {wishlistError ? <p className="form-feedback form-error" role="alert">{translate(wishlistError)}</p> : null}
    {isLoading ? <div className="empty-state" role="status">{translate("Loading current product details...")}</div> : null}
    {error ? <div className="empty-state" role="alert">{translate(error)}</div> : null}
    {!isLoading && !error && !savedProducts.length ? <div className="account-empty"><span className="empty-icon"><Heart size={28} /></span><h2>{translate(wishlist.length ? "Saved products are unavailable" : "Your wishlist is waiting")}</h2><p>{translate(wishlist.length ? "Some saved product IDs are no longer in the live catalogue." : "Save machines, accessories and parts while you compare the right fit for your workshop.")}</p><Link href="/products" className="btn btn-primary">{translate("Browse equipment")}</Link></div> : null}
    {!isLoading && !error && savedProducts.length ? <div className="wishlist-products">{savedProducts.map((product) => <article className="wishlist-product" key={product.id}><Link href={`/products/${product.slug}`} className="wishlist-product-image"><ManagedImage src={product.images[0]} alt={product.name} fill sizes="160px" /></Link><div className="wishlist-product-info"><span className="product-brand">{product.brand}</span><h2><Link href={`/products/${product.slug}`}>{product.name}</Link></h2><strong>{formatCurrency(product.price, "LKR", language)}</strong><span className={`availability ${product.stockStatus === "in_stock" ? "available" : ""}`}>{translate(product.stockStatus === "in_stock" ? "In stock" : product.stockStatus === "pre_order" ? "Available for pre-order" : "Currently unavailable")}</span><div className="wishlist-product-actions"><Link href={`/products/${product.slug}`} className="btn btn-small-outline">{translate("View product")}</Link><button type="button" className="btn btn-primary btn-small" disabled={product.stockStatus === "out_of_stock"} onClick={() => handleAddToCart(product)}><ShoppingBag size={15} /> {translate("Add to cart")}</button></div></div><button type="button" className="wishlist-remove" onClick={() => void handleRemoveFromWishlist(product)} aria-label={`${translate("Remove")} ${product.name}`}><Trash2 size={18} /></button></article>)}</div> : null}
  </AccountPanel>;
}
