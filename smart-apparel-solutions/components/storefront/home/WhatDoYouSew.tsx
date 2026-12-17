
"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Shirt,
  Layers,
  Armchair,
  Footprints,
  Dumbbell,
  Backpack,
  Wrench,
  Scissors,
  PanelsTopLeft,
  Flower2,
  ArrowRight,
  ArrowLeft,
  Check,
  RotateCcw,
  CornerDownLeft,
} from "lucide-react";
import { useLanguage } from "@/context/LanguageContext";
import { sewingApplications } from "@/data/sewingCustomization";
import { fetchProducts } from "@/lib/api/catalog";
import type { Product } from "@/types";
import ManagedImage from "@/components/ui/ManagedImage";

const applicationIcons = [
  Shirt,
  Layers,
  Armchair,
  Footprints,
  Dumbbell,
  Backpack,
  Wrench,
  Scissors,
  PanelsTopLeft,
  Flower2,
];

export default function WhatDoYouSew() {
  const [step, setStep] = useState(1);
  const [products, setProducts] = useState<Product[]>([]);
  const [isLoadingProducts, setIsLoadingProducts] = useState(true);
  const [productError, setProductError] = useState("");
  const { translate } = useLanguage();

  useEffect(() => {
    let active = true;
    fetchProducts()
      .then((items) => { if (active) setProducts(items); })
      .catch(() => { if (active) setProductError("Live product recommendations are unavailable."); })
      .finally(() => { if (active) setIsLoadingProducts(false); });
    return () => { active = false; };
  }, []);

  const [selectedApplication, setSelectedApplication] = useState("");
  const [selectedProductType, setSelectedProductType] = useState("");
  const [selectedOperation, setSelectedOperation] = useState("");

  const [customProductType, setCustomProductType] = useState("");
  const [customOperation, setCustomOperation] = useState("");

  const application = sewingApplications.find(
    (item) => item.id === selectedApplication
  );

  const productType = application?.productTypes.find(
    (item) => item.id === selectedProductType
  );

  const operation = productType?.operations.find(
    (item) => item.id === selectedOperation
  );

  const recommendedProducts = operation
    ? products.filter((product) =>
        operation.recommendedProductIds.includes(product.id)
      )
    : [];

    const handleApplicationSelect = (id: string) => {
      setSelectedApplication(id);
      setSelectedProductType("");
      setSelectedOperation("");
      setCustomProductType("");
      setCustomOperation("");
      setStep(2);
    };

  const handleProductTypeSelect = (id: string) => {
    setSelectedProductType(id);
    setSelectedOperation("");
    setCustomOperation("");
    setStep(3);
  };

  const resetCustomization = () => {
    setStep(1);
    setSelectedApplication("");
    setSelectedProductType("");
    setSelectedOperation("");
    setCustomProductType("");
    setCustomOperation("");
  };

  const canContinue =
    step === 1
      ? Boolean(selectedApplication)
      : step === 2
        ? Boolean(selectedProductType || customProductType.trim())
        : Boolean(selectedOperation || customOperation.trim());

  const selectedApplicationName =
    application?.title || "";

  const selectedProductTypeName =
    productType?.title || customProductType.trim();

  const selectedOperationName =
    operation?.title || customOperation.trim();

  const productImage = (product: Product) =>
    product.images?.[0] || "";

  return (
    <section className="what-sew-section">
      <div className="what-sew-container">
        <div className="what-sew-heading">
          <span className="what-sew-eyebrow">
            {translate("MACHINE FINDER")}
          </span>

          <h2>{translate("What do you sew?")}</h2>

          <p>
            {translate("Tell us what you make and what sewing operation you need to perform. We'll help you find suitable machines from our collection.")}
          </p>
        </div>

        <div className="what-sew-card">
          <div className="what-sew-progress">
            {[1, 2, 3].map((number) => (
              <div
                key={number}
                className={`what-sew-progress-step ${
                  step === number
                    ? "active"
                    : step > number
                      ? "completed"
                      : ""
                }`}
              >
                <span className="what-sew-progress-number">
                  {step > number ? <Check size={15} /> : number}
                </span>

                <span className="what-sew-progress-label">
                  {number === 1
                    ? translate("Application")
                    : number === 2
                      ? translate("Product type")
                      : translate("Operation")}
                </span>
              </div>
            ))}
          </div>

          <div className="what-sew-step-content">
            {step === 1 && (
              <>
                <div className="what-sew-step-heading">
                  <span>{translate("STEP 01")}</span>
                  <h3>{translate("What type of products do you make?")}</h3>
                  <p>
                    {translate("Select the application that best describes your sewing work.")}
                  </p>
                </div>

                <div className="what-sew-options">
                  {sewingApplications.map((item, index) => {
                    const Icon =
                      applicationIcons[index] || Shirt;

                    const isSelected =
                      selectedApplication === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`what-sew-option ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() =>
                          handleApplicationSelect(item.id)
                        }
                      >
                        <span className="what-sew-option-icon">
                          <Icon size={23} strokeWidth={1.7} />
                        </span>

                        <span className="what-sew-option-title">
                          {translate(item.title)}
                        </span>

                        {isSelected && (
                          <span className="what-sew-check">
                            <Check size={15} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="what-sew-step-heading">
                  <span>{translate("STEP 02")}</span>
                  <h3>{translate("What are you sewing?")}</h3>
                  <p>
                    {translate("Choose the product or garment type you work with.")}
                  </p>
                </div>

                <div className="what-sew-options">
                  {application?.productTypes.map((item) => {
                    const isSelected =
                      selectedProductType === item.id;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        className={`what-sew-option ${
                          isSelected ? "selected" : ""
                        }`}
                        onClick={() =>
                          handleProductTypeSelect(item.id)
                        }
                      >
                        <span className="what-sew-option-title">
                          {translate(item.title)}
                        </span>

                        {isSelected && (
                          <span className="what-sew-check">
                            <Check size={15} />
                          </span>
                        )}
                      </button>
                    );
                  })}
                </div>

                <div className="what-sew-custom-field">
                  <label htmlFor="custom-product-type">
                    {translate("Or enter your own product type")}
                  </label>

                  <input
                    id="custom-product-type"
                    type="text"
                    placeholder={translate("e.g. School uniforms")}
                    value={customProductType}
                    onChange={(event) => {
                      setCustomProductType(event.target.value);
                      setSelectedProductType("");
                      setSelectedOperation("");
                    }}
                    onKeyDown={(event) => {
                      if (event.key === "Enter" && customProductType.trim()) {
                        setStep(3);
                      }
                    }}
                  />
                 <p className="what-sew-input-hint">
                  <CornerDownLeft size={13} />
                  {translate("Type your operation above and press Enter")}
                </p>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="what-sew-step-heading">
                  <span>{translate("STEP 03")}</span>
                  <h3>{translate("Which sewing operation do you need?")}</h3>
                  <p>
                    {translate("Select the operation you want to perform on your")}{" "}
                    {translate(selectedProductTypeName.toLowerCase())}.
                  </p>
                </div>

                {productType && (
                  <div className="what-sew-options">
                    {productType.operations.map((item) => {
                      const isSelected =
                        selectedOperation === item.id;

                      return (
                        <button
                          key={item.id}
                          type="button"
                          className={`what-sew-option ${
                            isSelected ? "selected" : ""
                          }`}
                          onClick={() => {
                            setSelectedOperation(item.id);
                            setCustomOperation("");
                          }}
                        >
                          <span className="what-sew-option-title">
                            {translate(item.title)}
                          </span>

                          {isSelected && (
                            <span className="what-sew-check">
                              <Check size={15} />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}

                <div className="what-sew-custom-field">
                  <label htmlFor="custom-operation">
                    {translate("Or enter a different sewing operation")}
                  </label>

                  <input
                    id="custom-operation"
                    type="text"
                    placeholder={translate("e.g. Decorative stitching")}
                    value={customOperation}
                    onChange={(event) => {
                      setCustomOperation(event.target.value);
                      setSelectedOperation("");
                    }}
                  />
                </div>

                {canContinue && (
                  <div className="what-sew-results">
                    <div className="what-sew-results-heading">
                      <div>
                        <span>{translate("MACHINE RECOMMENDATIONS")}</span>
                        <h3>{translate("Machines for your operation")}</h3>
                      </div>
                    </div>

                    {isLoadingProducts ? (
                      <p role="status">{translate("Loading live product recommendations...")}</p>
                    ) : null}

                    {!isLoadingProducts && productError ? (
                      <p role="alert">{translate("Live product recommendations are unavailable.")}</p>
                    ) : null}
                    {!isLoadingProducts && !productError && recommendedProducts.length > 0 ? (
                      <div className="what-sew-product-list">
                        {recommendedProducts.map((product) => (
                          <div
                            className="what-sew-product"
                            key={product.id}
                          >
                            <ManagedImage
                              src={productImage(product)}
                              alt={product.name}
                              width={85}
                              height={85}
                            />

                            <div className="what-sew-product-info">
                              <span>{product.brand}</span>
                              <h4>{product.name}</h4>
                              <strong>
                                LKR {product.price.toLocaleString("en-LK")}
                              </strong>

                              <div className="what-sew-product-meta">
                                <span>
                                  {product.stockStatus === "in_stock"
                                  ? translate("In Stock")
                                  : product.stockStatus === "pre_order"
                                    ? translate("Pre-order")
                                    : translate("Out of Stock")}
                                </span>

                                <span
                                  className={
                                    product.stockStatus === "in_stock"
                                      ? "in-stock"
                                      : "not-in-stock"
                                  }
                                >
                                  {product.stockStatus === "in_stock"
                                    ? "In Stock"
                                    : product.stockStatus === "pre_order"
                                      ? "Pre-order"
                                      : "Out of Stock"}
                                </span>
                              </div>
                            </div>

                            <Link
                              href={`/products/${product.slug}`}
                              className="what-sew-view-link"
                            >
                              {translate("View Machine")}
                              <ArrowRight size={16} />
                            </Link>
                          </div>
                        ))}
                      </div>
                    ) : !isLoadingProducts && !productError ? (
                      <div className="what-sew-no-results">
                        <h4>{translate("No exact machine match found")}</h4>
<p>
                        {translate("We couldn't find a confirmed matching machine in our current collection. Contact our team and we can help identify a suitable solution.")}
                      </p>
                      </div>
                    ) : null}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="what-sew-footer">
            <div className="what-sew-selection-summary">
              {selectedApplicationName && (
                <span>{translate(selectedApplicationName)}</span>
              )}

              {selectedProductTypeName && (
                <span>{translate(selectedProductTypeName)}</span>
              )}

              {selectedOperationName && (
                <span>{translate(selectedOperationName)}</span>
              )}
            </div>

            <div className="what-sew-actions">
              {step > 1 && (
                <button
                  type="button"
                  className="what-sew-back-button"
                  onClick={() => setStep((current) => current - 1)}
                >
                  <ArrowLeft size={16} />
                  {translate("Back")}
                </button>
              )}

              {step === 3 && (
                <button
                  type="button"
                  className="what-sew-reset-button"
                  onClick={resetCustomization}
                >
                  <RotateCcw size={15} />
                  {translate("Start Again")}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
