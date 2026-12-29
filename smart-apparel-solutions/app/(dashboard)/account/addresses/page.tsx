"use client";

import { FormEvent, useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import {
  CheckCircle2,
  MapPin,
  Phone,
  Plus,
  Star,
  Trash2,
  User,
  X,
} from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

type SavedAddress = Record<string, unknown>;

function getId(address: SavedAddress): string | null {
  const id = address.address_id;
  return typeof id === "string" || typeof id === "number" ? String(id) : null;
}

export default function AddressesPage() {
  const { translate } = useLanguage();
  const { showToast } = useToast();
  const [addresses, setAddresses] = useState<SavedAddress[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [pendingRemove, setPendingRemove] = useState<SavedAddress | null>(null);

  const [label, setLabel] = useState("");
  const [recipientName, setRecipientName] = useState("");
  const [phone, setPhone] = useState("");
  const [line1, setLine1] = useState("");
  const [city, setCity] = useState("");
  const [postalCode, setPostalCode] = useState("");
  const [country, setCountry] = useState("LK");
  const [setAsDefault, setSetAsDefault] = useState(false);

  const isFirstAddress = !isLoading && addresses.length === 0;
  const formOpen = showForm || isFirstAddress;

  const loadAddresses = useCallback(async () => {
    const result = await customerService.getAddresses();
    if (!result.success || !Array.isArray(result.data)) {
      throw new Error(result.message || "Unable to load saved addresses.");
    }
    setAddresses(result.data);
  }, []);

  useEffect(() => {
    let active = true;
    loadAddresses()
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
  }, [loadAddresses]);

  // Auto-hide success message
  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(""), 3500);
    return () => clearTimeout(timer);
  }, [notice]);

  // Close the confirm dialog with Escape
  useEffect(() => {
    if (!pendingRemove) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setPendingRemove(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [pendingRemove]);

  async function setDefaultFlag(id: string, value: boolean) {
    const result = await customerService.updateAddress(id, {
      is_default: value,
    });
    if (!result.success) {
      throw new Error(
        result.message || "Unable to update the default address.",
      );
    }
  }

  function resetForm() {
    setLabel("");
    setRecipientName("");
    setPhone("");
    setLine1("");
    setCity("");
    setPostalCode("");
    setCountry("LK");
    setSetAsDefault(false);
  }

  function closeForm() {
    resetForm();
    setShowForm(false);
  }

  async function addAddress(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving) return;

    setIsSaving(true);
    setError("");
    setNotice("");

    const makeDefault = addresses.length === 0 || setAsDefault;
    const currentDefault = addresses.find((entry) => entry.is_default === true);
    const currentDefaultId = currentDefault ? getId(currentDefault) : null;
    let demotedId: string | null = null;

    try {
      // Demote the old default first so only one default exists.
      if (makeDefault && currentDefaultId) {
        await setDefaultFlag(currentDefaultId, false);
        demotedId = currentDefaultId;
      }

      const result = await customerService.createAddress({
        address_name: label.trim() || "Saved address",
        recipient_name: recipientName.trim(),
        phone: phone.trim(),
        address_line_1: line1.trim(),
        city: city.trim(),
        postcode: postalCode.trim(),
        country_code: country.trim().toUpperCase(),
        is_default: makeDefault,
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
      // Roll back so the user never ends up with no default.
      if (demotedId) {
        try {
          await setDefaultFlag(demotedId, true);
        } catch {
          /* keep original error visible */
        }
      }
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

  async function setDefaultAddress(address: SavedAddress) {
    const id = getId(address);
    if (!id || address.is_default === true || busyId) return;

    setBusyId(id);
    setError("");
    setNotice("");

    try {
      const currentDefault = addresses.find(
        (entry) => entry.is_default === true,
      );
      const currentId = currentDefault ? getId(currentDefault) : null;

      if (currentId) await setDefaultFlag(currentId, false);
      await setDefaultFlag(id, true);

      await loadAddresses();
      setNotice(translate("Default address updated."));
      showToast(translate("Address updated successfully"), "success");
    } catch (updateError) {
      const message =
        updateError instanceof Error
          ? updateError.message
          : "Unable to update the default address.";
      setError(message);
      showToast(translate(message), "error");
      try {
        await loadAddresses();
      } catch {
        /* keep original error visible */
      }
    } finally {
      setBusyId(null);
    }
  }

  async function confirmRemove() {
    if (!pendingRemove) return;

    const id = getId(pendingRemove);
    const wasDefault = pendingRemove.is_default === true;
    setPendingRemove(null);
    if (!id) return;

    setBusyId(id);
    setError("");
    setNotice("");

    try {
      const result = await customerService.deleteAddress(id);
      if (!result.success) {
        throw new Error(result.message || "Unable to remove this address.");
      }
      showToast(
        translate("Address deleted successfully"),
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
      description={translate(
        "Manage the places where your equipment and parts should arrive.",
      )}
    >
      {error ? (
        <div className="ui-alert ui-alert-error" role="alert">
          <X size={16} aria-hidden />
          {translate(error)}
        </div>
      ) : null}

      {notice ? (
        <div className="ui-alert ui-alert-success" role="status">
          <CheckCircle2 size={16} aria-hidden />
          {translate(notice)}
        </div>
      ) : null}

      {isLoading ? (
        <div className="saved-address-list" role="status" aria-busy="true">
          <div className="account-skeleton address-skeleton" />
          <div className="account-skeleton address-skeleton" />
          <span className="sr-only">
            {translate("Loading saved addresses...")}
          </span>
        </div>
      ) : null}

      {!isLoading && addresses.length ? (
        <>
          <div className="section-toolbar">
            <p>
              {addresses.length}{" "}
              {translate(
                addresses.length === 1 ? "saved address" : "saved addresses",
              )}
            </p>
            {!formOpen ? (
              <button
                type="button"
                className="btn btn-primary btn-small"
                onClick={() => setShowForm(true)}
              >
                <Plus size={15} aria-hidden />
                {translate("Add address")}
              </button>
            ) : null}
          </div>

          <div className="saved-address-list">
            {addresses.map((address) => {
              const id = getId(address);
              const isDefault = address.is_default === true;
              const isBusy = id !== null && busyId === id;
              const recipient = String(address.recipient_name ?? "");

              return (
                <article
                  key={id ?? String(address.address_line_1)}
                  className={`saved-address-card${isDefault ? " is-default" : ""}`}
                >
                  <div className="saved-address-details">
                    <div className="saved-address-title">
                      <MapPin size={16} aria-hidden />
                      <h2>{translate(String(address.address_name ?? "Saved address"))}</h2>
                      {isDefault ? (
                        <span className="default-badge">
                          <Star size={11} aria-hidden />
                          {translate("Default")}
                        </span>
                      ) : null}
                    </div>

                    <p className="saved-address-line">
                      <User size={14} aria-hidden />
                      {recipient}
                    </p>
                    <p>{String(address.address_line_1 ?? "")}</p>
                    <p>
                      {[address.city, address.postcode, address.country_code]
                        .filter(Boolean)
                        .join(", ")}
                    </p>
                    {address.phone ? (
                      <p className="saved-address-line">
                        <Phone size={14} aria-hidden />
                        {String(address.phone)}
                      </p>
                    ) : null}
                  </div>

                  <div className="saved-address-actions">
                    {!isDefault ? (
                      <button
                        type="button"
                        className="btn btn-outline btn-small"
                        onClick={() => void setDefaultAddress(address)}
                        disabled={busyId !== null}
                        aria-label={`${translate("Set as default")}: ${recipient}`}
                      >
                        {isBusy
                          ? translate("Updating...")
                          : translate("Set as default")}
                      </button>
                    ) : null}

                    <button
                      type="button"
                      className="btn btn-danger-outline btn-small"
                      onClick={() => setPendingRemove(address)}
                      disabled={busyId !== null}
                      aria-label={`${translate("Remove")}: ${recipient}`}
                    >
                      <Trash2 size={14} aria-hidden />
                      {translate("Remove")}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </>
      ) : null}

      {isFirstAddress ? (
        <div className="account-empty" role="status">
          <span className="empty-icon">
            <MapPin size={28} aria-hidden />
          </span>
          <h2>{translate("No saved addresses yet")}</h2>
          <p>{translate("Add an address to speed up future checkouts.")}</p>
        </div>
      ) : null}

      {formOpen ? (
        <form className="account-card account-form" onSubmit={addAddress}>
          <div className="account-form-header">
            <h2>{translate("Add an address")}</h2>
            {!isFirstAddress ? (
              <button
                type="button"
                className="account-form-close"
                onClick={closeForm}
                aria-label={translate("Close form")}
              >
                <X size={18} aria-hidden />
              </button>
            ) : null}
          </div>

          <div className="account-form-grid">
            <label>
              {translate("Address label (optional)")}
              <input
                value={label}
                onChange={(event) => setLabel(event.target.value)}
                maxLength={50}
                placeholder={translate("e.g. Home, Office")}
              />
            </label>
            <label>
              {translate("Recipient name")}
              <input
                value={recipientName}
                onChange={(event) => setRecipientName(event.target.value)}
                maxLength={100}
                autoComplete="name"
                required
              />
            </label>
            <label>
              {translate("Phone")}
              <input
                type="tel"
                value={phone}
                onChange={(event) => setPhone(event.target.value)}
                maxLength={25}
                autoComplete="tel"
                required
              />
            </label>
            <label>
              {translate("Address")}
              <input
                value={line1}
                onChange={(event) => setLine1(event.target.value)}
                maxLength={200}
                autoComplete="address-line1"
                required
              />
            </label>
            <label>
              {translate("City")}
              <input
                value={city}
                onChange={(event) => setCity(event.target.value)}
                maxLength={100}
                autoComplete="address-level2"
                required
              />
            </label>
            <label>
              {translate("Postal code")}
              <input
                value={postalCode}
                onChange={(event) => setPostalCode(event.target.value)}
                maxLength={20}
                autoComplete="postal-code"
                required
              />
            </label>
            <label>
              {translate("Country code")}
              <input
                value={country}
                onChange={(event) =>
                  setCountry(
                    event.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase(),
                  )
                }
                maxLength={2}
                minLength={2}
                autoComplete="country"
                title={translate("Two-letter country code, e.g. LK")}
                required
              />
            </label>
          </div>

          {isFirstAddress ? (
            <p className="address-default-note">
              <Star size={14} aria-hidden />
              {translate(
                "Your first address will automatically be your default.",
              )}
            </p>
          ) : (
            <label className="address-default-checkbox">
              <input
                type="checkbox"
                checked={setAsDefault}
                onChange={(event) => setSetAsDefault(event.target.checked)}
              />
              <span>
                <strong>{translate("Set as default address")}</strong>
                <small>
                  {translate("Your current default stays saved in your list.")}
                </small>
              </span>
            </label>
          )}

          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-primary"
              disabled={isSaving}
            >
              {isSaving ? translate("Saving...") : translate("Save address")}
            </button>
            {!isFirstAddress ? (
              <button
                type="button"
                className="btn btn-outline"
                onClick={closeForm}
                disabled={isSaving}
              >
                {translate("Cancel")}
              </button>
            ) : null}
          </div>
        </form>
      ) : null}

      {pendingRemove
        ? createPortal(
            <div
              className="ui-dialog-backdrop"
              onClick={() => setPendingRemove(null)}
            >
              <div
                className="ui-dialog"
                role="dialog"
                aria-modal="true"
                aria-labelledby="remove-address-title"
                onClick={(event) => event.stopPropagation()}
              >
                <h2 id="remove-address-title">
                  {translate("Remove this address?")}
                </h2>
                <p>
                  {translate(String(pendingRemove.address_name ?? "Saved address"))} ·{" "}
                  {String(pendingRemove.address_line_1 ?? "")}
                  {pendingRemove.is_default === true && addresses.length > 1
                    ? ` — ${translate("Your next address will become the default.")}`
                    : ""}
                </p>
                <div className="ui-dialog-actions">
                  <button
                    type="button"
                    className="btn btn-outline"
                    onClick={() => setPendingRemove(null)}
                    autoFocus
                  >
                    {translate("Cancel")}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => void confirmRemove()}
                  >
                    {translate("Remove")}
                  </button>
                </div>
              </div>
            </div>,
            document.body,
          )
        : null}
    </AccountPanel>
  );
}