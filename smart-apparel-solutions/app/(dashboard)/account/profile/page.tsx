
"use client";

import { FormEvent, useEffect, useState } from "react";
import { Camera, UserRound } from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { useAuth } from "@/hooks/useAuth";
import { customerService } from "@/services/customerService";
import {
  deleteImage,
  listImages,
  replaceImage,
  uploadImage,
} from "@/services/imageService";
import ManagedImage from "@/components/ui/ManagedImage";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

export default function ProfilePage() {
  const { translate } = useLanguage();
  const { showToast } = useToast();
  const { user, updateUser } = useAuth();

  const [name, setName] = useState(user?.name ?? "");
  const [phone, setPhone] = useState("");
  const [avatar, setAvatar] = useState<string | null>(null);
  const [avatarImageId, setAvatarImageId] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [isSavingAvatar, setIsSavingAvatar] = useState(false);
  const [avatarSuccess, setAvatarSuccess] = useState("");
  const [submitError, setSubmitError] = useState("");
  const [avatarError, setAvatarError] = useState("");
  const [initialName, setInitialName] = useState(user?.name ?? "");
  const [initialPhone, setInitialPhone] = useState("");
  const [isSaving, setIsSaving] = useState(false);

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
            error instanceof Error
              ? error.message
              : "Unable to load your profile.",
          );
        }
      });

    return () => {
      active = false;
    };
  }, [user]);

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
    setAvatarSuccess("");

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

  async function saveAvatar() {
    if (!avatarFile || isSavingAvatar) return;

    setIsSavingAvatar(true);
    setAvatarError("");
    setAvatarSuccess("");

    try {
      const saved = avatarImageId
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
      setIsSavingAvatar(false);
    }
  }

  const dirty = name !== initialName || phone !== initialPhone;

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
            <div className="profile-avatar-wrap">
              <div className="account-avatar large profile-avatar-preview">
                {avatarPreview || avatar ? (
                  <ManagedImage
                    src={avatarPreview || avatar}
                    alt={translate("Profile photo")}
                    width={96}
                    height={96}
                  />
                ) : (
                  <UserRound size={25} />
                )}
              </div>

              <label
                className="profile-avatar-action"
                title={translate("Change photo")}
              >
                <Camera size={14} aria-hidden />

                <span className="sr-only">
                  {translate("Upload profile photo")}
                </span>

                <input
                  type="file"
                  accept="image/*"
                  disabled={isSavingAvatar}
                  onChange={(event) =>
                    onAvatarChange(event.target.files?.[0] ?? null)
                  }
                />
              </label>
            </div>

            <div className="profile-photo-controls">
              <small>
                {translate("Choose a photo and save it to your account.")}
              </small>

              {avatarFile ? (
                <div className="profile-photo-buttons">
                  <button
                    type="button"
                    className="btn btn-small-outline"
                    onClick={() => void saveAvatar()}
                    disabled={isSavingAvatar}
                  >
                    {isSavingAvatar
                      ? translate("Saving photo...")
                      : translate("Save photo")}
                  </button>

                  <button
                    type="button"
                    className="profile-avatar-remove"
                    onClick={() => void removeAvatar()}
                    disabled={isSavingAvatar}
                  >
                    {translate("Cancel photo")}
                  </button>
                </div>
              ) : avatarImageId ? (
                <button
                  type="button"
                  className="profile-avatar-remove"
                  onClick={() => void removeAvatar()}
                  disabled={isSavingAvatar}
                >
                  {translate("Remove photo")}
                </button>
              ) : null}

              {avatarError ? (
                <p className="form-error-text" role="alert">
                  {translate(avatarError)}
                </p>
              ) : null}

              {avatarSuccess ? (
                <p className="form-success-text" role="status">
                  {translate(avatarSuccess)}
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

            <input
              id="profile-name"
              name="name"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setSubmitError("");
              }}
              autoComplete="name"
              required
            />
          </label>

          <label htmlFor="profile-email">
            {translate("Email address")}

            <input
              id="profile-email"
              name="email"
              value={user?.email ?? ""}
              readOnly
              autoComplete="email"
            />
          </label>

          <label htmlFor="profile-phone">
            {translate("Phone number")}

            <input
              id="profile-phone"
              name="phone"
              value={phone}
              onChange={(event) => {
                setPhone(event.target.value);
                setSubmitError("");
              }}
              autoComplete="tel"
            />
          </label>
        </div>

        <div className="form-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={isSaving}
          >
            {isSaving
              ? translate("Saving...")
              : translate("Save changes")}
          </button>

          <button
            type="button"
            className="btn btn-outline"
            onClick={cancel}
            disabled={!dirty}
          >
            {translate("Cancel")}
          </button>

          {submitError ? (
            <p className="form-feedback form-error" role="alert">
              {translate(submitError)}
            </p>
          ) : null}
        </div>
      </form>
    </AccountPanel>
  );
}
