"use client";

import { ChangeEvent, FormEvent, useEffect, useRef, useState } from "react";
import { Camera, CheckCircle2, Lock, Pencil, UserRound } from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { useAuth } from "@/hooks/useAuth";
import { customerService } from "@/services/customerService";
import { listImages, replaceImage, uploadImage } from "@/services/imageService";
import ManagedImage from "@/components/ui/ManagedImage";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

export default function ProfilePage() {
  const { translate } = useLanguage();
  const { showToast } = useToast();
  const { user, updateUser } = useAuth();

  const fileInputRef = useRef<HTMLInputElement>(null);

  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState("");
  const [initialName, setInitialName] = useState(user?.name ?? "");
  const [initialPhone, setInitialPhone] = useState("");

  const [avatar, setAvatar] = useState<string | null>(null);
  const [avatarImageId, setAvatarImageId] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarError, setAvatarError] = useState("");

  const [submitError, setSubmitError] = useState("");
  const [saved, setSaved] = useState(false);
  const [isSaving, setIsSaving] = useState(false);

  /* ---------- Load profile (unchanged) ---------- */
  useEffect(() => {
    if (!user) return;

    let active = true;

    customerService
      .getProfile()
      .then((result) => {
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unable to load your profile.");
        }

        const profile = result.data[0];
        if (!active || !profile) return;

        const profileName = String(profile.full_name ?? user.name);
        const profilePhone = String(profile.phone ?? "");

        setName(profileName);
        setInitialName(profileName);
        setPhone(profilePhone);
        setInitialPhone(profilePhone);

        const existingAvatar = profile.avatar_url ?? profile.avatar;
        if (typeof existingAvatar === "string" && existingAvatar) {
          setAvatar(existingAvatar);
          updateUser({ avatar: existingAvatar });
        }

        const customerId = String(profile.website_customer_id ?? user.id);

        void listImages({
          category: "user_avatar",
          entityType: "user",
          entityId: customerId,
          perPage: 10,
        })
          .then((images) => {
            if (!active || !images.length) return;
            const current = images[0];
            setAvatarImageId(current.image_id);
            setAvatar(current.public_url || null);
            updateUser({ avatar: current.public_url || undefined });
          })
          .catch((error: unknown) => {
            if (active) {
              setAvatarError(
                error instanceof Error
                  ? error.message
                  : "Unable to load your profile photo.",
              );
            }
          });
      })
      .catch((error: unknown) => {
        if (active) {
          setSubmitError(
            error instanceof Error ? error.message : "Unable to load your profile.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  useEffect(
    () => () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);
    },
    [avatarPreview],
  );

  async function save(event: FormEvent) {
    event.preventDefault();

    setIsSaving(true);
    setSubmitError("");

    try {
      const result = await customerService.updateProfile({
        full_name: name.trim(),
        phone: phone.trim(),
      });

      if (!result.success) {
        throw new Error(result.message || "Unable to save your profile.");
      }

      setInitialName(name.trim());
      setInitialPhone(phone.trim());

      updateUser({ name: name.trim() });

      showToast(
        translate("Profile updated successfully"),
        "success",
      );
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to save your profile.";

        setSubmitError(message);
        showToast(translate(message), "error");
      } finally {
        setIsSaving(false);
      }
  }

  function cancel() {
    setName(initialName);
    setPhone(initialPhone);
  }

  function onAvatarChange(file: File | null) {
    if (!file) return;

    setAvatarError("");
    setSaved(false);

    if (!file.type.startsWith("image/")) {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);

      setAvatarFile(null);
      setAvatarPreview(null);
      setAvatarError("Choose a valid image file.");

      showToast(
        translate("Choose a valid image file."),
        "error",
      );

      return;
    }

    if (avatarPreview) URL.revokeObjectURL(avatarPreview);

    setAvatarFile(file);
    setAvatarPreview(URL.createObjectURL(file));
  }

  /* ---------- Single save for details + photo ---------- */
  async function save(event: FormEvent) {
    event.preventDefault();
    if (!hasChanges || isSaving) return;

    setIsSaving(true);
    setSubmitError("");
    setAvatarError("");
    setSaved(false);

    try {
      if (detailsChanged) {
        const updatedName = name.trim();
        const updatedPhone = phone.trim();

        const result = await customerService.updateProfile({
          full_name: updatedName,
          phone: updatedPhone,
        });

        if (!result.success) {
          throw new Error(result.message || "Unable to save your profile.");
        }

        setName(updatedName);
        setPhone(updatedPhone);
        setInitialName(updatedName);
        setInitialPhone(updatedPhone);
        updateUser({ name: updatedName });
      }

      if (avatarFile) {
        const savedImage = avatarImageId
          ? await replaceImage(avatarImageId, avatarFile)
          : await uploadImage(avatarFile, {
              category: "user_avatar",
              entityType: "user",
            });

      setAvatarImageId(saved.image_id);
      setAvatar(saved.public_url || null);
      updateUser({ avatar: saved.public_url || undefined });
      setAvatarFile(null);
      setAvatarPreview(null);
      setAvatarSuccess("Profile photo saved.");

      showToast(
        translate("Profile photo updated successfully"),
        "success",
      );
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to save your profile photo.";

        setAvatarError(message);
        showToast(translate(message), "error");
      } finally {
        setIsSavingAvatar(false);
      }
  }

  async function removeAvatar() {
    if (avatarFile) {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview);

      setAvatarPreview(null);
      setAvatarFile(null);

      return;
    }

    if (
      !avatarImageId ||
      !window.confirm(translate("Remove your profile photo?"))
    ) {
      return;
    }

    setIsSavingAvatar(true);
    setAvatarError("");
    setAvatarSuccess("");

    try {
      await deleteImage(avatarImageId);

      setAvatarImageId(null);
      setAvatar(null);
      updateUser({ avatar: undefined });
      setAvatarSuccess("Profile photo removed.");

      showToast(
        translate("Profile photo removed successfully"),
        "success",
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to remove your profile photo.";

      setAvatarError(message);
      showToast(translate(message), "error");
    } finally {
      setIsSaving(false);
    }
  }

  const displayedAvatar = avatarPreview || avatar;

  return (
    <AccountPanel
      title={translate("My profile")}
      description={translate(
        "Keep your contact details current for faster quotations and delivery updates.",
      )}
    >
      <form className="account-card account-form" onSubmit={save}>
        <div className="profile-hero">
          <div className="profile-photo-section">
            <div className="account-avatar large profile-avatar-preview">
              {displayedAvatar ? (
                <ManagedImage
                  src={displayedAvatar}
                  alt={translate("Profile photo")}
                  width={96}
                  height={96}
                />
              ) : (
                <UserRound size={25} />
              )}
            </div>

            <div className="profile-photo-controls">
              <button
                type="button"
                className="btn btn-small-outline"
                onClick={() => fileInputRef.current?.click()}
                disabled={isSaving}
              >
                <Camera size={14} aria-hidden />
                {translate("Update photo")}
              </button>

              <input
                ref={fileInputRef}
                type="file"
                accept="image/png,image/jpeg"
                hidden
                onChange={onAvatarChange}
              />

              <small>
                {translate("Upload a profile picture (JPG or PNG, max 2MB)")}
              </small>

              {avatarFile ? (
                <small className="profile-photo-pending">
                  {translate("New photo selected. Click Save changes to apply it.")}
                </small>
              ) : null}

              {avatarError ? (
                <p className="form-error-text" role="alert">
                  {translate(avatarError)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="profile-information-heading">
            <h2>{translate("Personal information")}</h2>
            <p>
              {translate(
                "Your profile is loaded and saved securely to your customer account.",
              )}
            </p>
          </div>
        </div>

        <div className="account-form-grid">
          <label htmlFor="profile-name">
            {translate("Full name")}
            <div className="profile-input-wrap">
              <input
                id="profile-name"
                name="name"
                value={name}
                onChange={(event) => {
                  setName(event.target.value);
                  setSubmitError("");
                  setSaved(false);
                }}
                autoComplete="name"
                required
              />
              <Pencil size={14} className="profile-input-icon" aria-hidden />
            </div>
          </label>

          <label htmlFor="profile-email">
            {translate("Email address")}
            <div className="profile-input-wrap is-locked">
              <input
                id="profile-email"
                name="email"
                value={user?.email ?? ""}
                readOnly
                autoComplete="email"
                title={translate("Email cannot be changed")}
              />
              <Lock size={14} className="profile-input-icon" aria-hidden />
            </div>
          </label>

          <label htmlFor="profile-phone">
            {translate("Phone number")}
            <div className="profile-input-wrap">
              <input
                id="profile-phone"
                name="phone"
                value={phone}
                onChange={(event) => {
                  setPhone(event.target.value);
                  setSubmitError("");
                  setSaved(false);
                }}
                autoComplete="tel"
              />
              <Pencil size={14} className="profile-input-icon" aria-hidden />
            </div>
          </label>
        </div>

        {submitError ? (
          <p className="form-feedback form-error" role="alert">
            {translate(submitError)}
          </p>
        ) : null}

        {hasChanges ? (
          <div className="form-actions is-visible">
            <button type="submit" className="btn btn-primary" disabled={isSaving}>
              {isSaving ? translate("Saving...") : translate("Save changes")}
            </button>
          </div>
        ) : saved ? (
          <div className="form-actions is-visible" role="status">
            <span className="saved-message">
              <CheckCircle2 size={16} aria-hidden />
              {translate("Changes saved")}
            </span>
          </div>
        ) : null}
      </form>
    </AccountPanel>
  );
}