"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import AccountPanel from "@/components/account/AccountPanel";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

type SavedAddress = Record<string, unknown>;

export default function AddressesPage() {
  const { translate } = useLanguage();
  const { showToast } = useToast();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("LK");

  const loadAddresses = useCallback(async () => {
    const result = await customerService.getAddresses();
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error(result.message || "Unable to load saved addresses.");
    }
    setAddresses(result.data);
  }, []);

  useEffect(() => {
    let active = true;
    customerService
      .getAddresses()
      .then((result) => {
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unable to load saved addresses.");
        }
        if (active) setAddresses(result.data);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load saved addresses.",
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

  async function addAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSaving(true);
    setError("");
    try {
      const result = await customerService.createAddress({
        address_name: "Saved address",
        recipient_name: recipientName.trim(),
        phone: phone.trim(),
        address_line_1: line1.trim(),
        city: city.trim(),
        postcode: postalCode.trim(),
        country_code: country,
        is_default: addresses.length === 0,
      });
      if (!result.success) {
        throw new Error(result.message || "Unable to save this address.");
      }
      await loadAddresses();

      showToast(
        translate("Address saved successfully"),
        "success",
      );

      setRecipientName("");
      setPhone("");
      setLine1("");
      setCity("");
      setPostalCode("");
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : "Unable to save this address.",
      );
      showToast(
        saveError instanceof Error
          ? saveError.message
          : translate("Unable to save this address."),
        "error",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function removeAddress(address: SavedAddress) {
    const id = address.address_id;
    if (typeof id !== "string" && typeof id !== "number") return;
    setError("");
    try {
      const result = await customerService.deleteAddress(String(id));
      if (!result.success) {
        throw new Error(result.message || "Unable to remove this address.");
      }
      showToast(
          translate("Address removed successfully"),
          "success",
        );
      setAddresses((current) =>
        current.filter((entry) => entry.address_id !== id),
      );
    } catch (removeError) {
        const message =
          removeError instanceof Error
            ? removeError.message
            : "Unable to remove this address.";

        setError(message);
        showToast(translate(message), "error");
      }
  }

  return (
    <AccountPanel
      title={translate("Saved addresses")}
      description={translate("Manage the places where your equipment and parts should arrive.")}
    >
      {error ? (
        <p className="form-feedback form-error" role="alert">
          {translate(error)}
        </p>
      ) : null}

      {isLoading ? (
        <p role="status">{translate("Loading saved addresses...")}</p>
      ) : null}

      {!isLoading && addresses.length ? (
        <div className="saved-address-list">
          {addresses.map((address) => (
            <article
              key={String(address.address_id)}
              className="saved-address-card"
            >
              <div className="saved-address-details">
                <h2>{String(address.address_name ?? "Saved address")}</h2>
                <p>{String(address.recipient_name ?? "")}</p>
                <p>{String(address.address_line_1 ?? "")}</p>
                <p>
                  {[address.city, address.postcode, address.country_code]
                    .filter(Boolean)
                    .join(", ")}
                </p>
                <p>{String(address.phone ?? "")}</p>
                {address.is_default === true ? (
                  <strong>{translate("Default address")}</strong>
                ) : null}
              </div>
              <button
                type="button"
                className="btn address-remove-button"
                onClick={() => void removeAddress(address)}
              >
                {translate("Remove")}
              </button>
            </article>
          ))}
        </div>
      ) : null}

      {!isLoading && !addresses.length ? (
        <div className="empty-state" role="status">
          <h2>{translate("No saved addresses yet")}</h2>
          <p>{translate("Add an address to speed up future checkouts.")}</p>
        </div>
      ) : null}

      <form className="account-card account-form" onSubmit={addAddress}>
        <h2>{translate("Add an address")}</h2>
        <div className="account-form-grid">
          <label>
            {translate("Recipient name")}
            <input
              value={recipientName}
              onChange={(event) => setRecipientName(event.target.value)}
              maxLength={100}
              required
            />
          </label>
          <label>
            {translate("Phone")}
            <input
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              maxLength={25}
              required
            />
          </label>
          <label>
            {translate("Address")}
            <input
              value={line1}
              onChange={(event) => setLine1(event.target.value)}
              maxLength={200}
              required
            />
          </label>
          <label>
            {translate("City")}
            <input
              value={city}
              onChange={(event) => setCity(event.target.value)}
              maxLength={100}
              required
            />
          </label>
          <label>
            {translate("Postal code")}
            <input
              value={postalCode}
              onChange={(event) => setPostalCode(event.target.value)}
              maxLength={20}
              required
            />
          </label>
          <label>
            {translate("Country code")}
            <input
              value={country}
              onChange={(event) => setCountry(event.target.value)}
              maxLength={2}
              required
            />
          </label>
        </div>
        <button type="submit" className="btn btn-primary" disabled={isSaving}>
          {isSaving ? translate("Saving...") : translate("Save address")}
        </button>
      </form>
    </AccountPanel>
  );
}
