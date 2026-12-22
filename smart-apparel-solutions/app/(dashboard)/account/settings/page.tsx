"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, LockKeyhole, LogOut, Trash2 } from "lucide-react";
import AccountPanel from "@/components/account/AccountPanel";
import { useAuth } from "@/hooks/useAuth";
import { Modal } from "@/components/ui/modal";
import { authService } from "@/services/authService";
import { customerService } from "@/services/customerService";
import { useLanguage } from "@/context/LanguageContext";
import { useToast } from "@/context/ToastContext";

export default function UserSettingsPage() {
  const router = useRouter();
  const { translate } = useLanguage();
  const { logout } = useAuth();
  const { showToast } = useToast();
  const [deleteError, setDeleteError] = useState("");
  const [confirmLogout, setConfirmLogout] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteReason, setDeleteReason] = useState("");
  const [isDeleting, setIsDeleting] = useState(false);
  const [oldPassword, setOldPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [passwordError, setPasswordError] = useState("");
  const [passwordChanged, setPasswordChanged] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [emailUpdates, setEmailUpdates] = useState(false);
  const [whatsappUpdates, setWhatsappUpdates] = useState(false);
  const [preferencesError, setPreferencesError] = useState("");
  const [preferencesSaved, setPreferencesSaved] = useState(false);
  const [isSavingPreferences, setIsSavingPreferences] = useState(false);

  useEffect(() => {
    let active = true;
    customerService
      .getPreferences()
      .then((result) => {
        if (!result.success || !Array.isArray(result.data)) {
          throw new Error(result.message || "Unable to load preferences.");
        }
        const preferences = result.data[0];
        if (active && preferences) {
          setEmailUpdates(preferences.email_updates === true);
          setWhatsappUpdates(preferences.whatsapp_updates === true);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setPreferencesError(
            error instanceof Error ? error.message : "Unable to load preferences.",
          );
          showToast(
            translate(
              error instanceof Error
                ? error.message
                : "Unable to load preferences.",
            ),
            "error",
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  async function savePreferences(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsSavingPreferences(true);
    setPreferencesError("");
    setPreferencesSaved(false);
    try {
      const result = await customerService.savePreferences({
        email_updates: emailUpdates,
        whatsapp_updates: whatsappUpdates,
        consent_version: "v1",
      });
      if (!result.success) {
        throw new Error(result.message || "Unable to save preferences.");
      }
      setPreferencesSaved(true);
      showToast(
        translate("Preferences saved successfully."),
        "success",
      );
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to save preferences.";

      setPreferencesError(message);
      showToast(translate(message), "error");
    } finally {
      setIsSavingPreferences(false);
    }
  }

  async function changePassword(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isChangingPassword) return;
    if (newPassword.length < 8 || newPassword !== confirmPassword) {
      const message =
        newPassword.length < 8
          ? "The new password must be at least 8 characters."
          : "The new passwords do not match.";

      setPasswordError(message);
      showToast(translate(message), "error");
      return;
    }

    setIsChangingPassword(true);
    setPasswordError("");
    setPasswordChanged(false);
    try {
      const result = await authService.changePassword({
        currentPassword: oldPassword,
        newPassword,
      });
      if (!result.success) throw new Error(result.message || "Unable to update the password.");
      setPasswordChanged(true);
      showToast(
        translate("Password updated successfully."),
        "success",
      );
      setOldPassword("");
      setNewPassword("");
      setConfirmPassword("");
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : "Unable to update the password.";

        setPasswordError(message);
        showToast(translate(message), "error");
      } finally {
        setIsChangingPassword(false);
      }
  }

  async function handleLogout() {
    try {
      await logout();
      setConfirmLogout(false);
      router.replace("/login");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to sign out.";

      setLogoutError(message);
      showToast(translate(message), "error");
    }
  }

  function closeDeleteModal() {
    if (isDeleting) return;
    setConfirmDelete(false);
    setDeletePassword("");
    setDeleteReason("");
    setDeleteError("");
  }

  async function handleDelete(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isDeleting) return;

    setIsDeleting(true);
    setDeleteError("");
    try {
      const result = await authService.deleteAccount({
        currentPassword: deletePassword,
        reason: deleteReason,
      });
      if (!result.success) {
        throw new Error(result.message || "Unable to delete your account.");
      }

      window.location.replace("/login?deleted=1");
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to delete your account.";

      setDeleteError(message);
      showToast(translate(message), "error");
    } finally {
      setIsDeleting(false);
    }
  }
  return (
    <AccountPanel
      title={translate("Account settings")}
      description={translate("Choose how we keep you informed and manage your account security.")}
    >
      <div className="settings-stack">
        <form className="account-card settings-card" onSubmit={savePreferences}>
          <div className="settings-heading">
            <span className="stat-icon blue" aria-hidden>
              <Bell size={19} />
            </span>
            <div>
              <h2>{translate("Notification preferences")}</h2>
              <p>{translate("Choose how you would like to receive customer updates.")}</p>
            </div>
          </div>
          <label>
            <input
              type="checkbox"
              checked={emailUpdates}
              onChange={(event) => setEmailUpdates(event.target.checked)}
            />
            {translate("Email updates")}
          </label>
          <label>
            <input
              type="checkbox"
              checked={whatsappUpdates}
              onChange={(event) => setWhatsappUpdates(event.target.checked)}
            />
            {translate("WhatsApp updates")}
          </label>
          {preferencesError ? (
            <p className="form-feedback form-error" role="alert">
              {translate(preferencesError)}
            </p>
          ) : null}
          {preferencesSaved ? (
            <p className="form-feedback form-success" role="status">
              {translate("Preferences saved.")}
            </p>
          ) : null}
          <button type="submit" className="btn btn-primary" disabled={isSavingPreferences}>
            {isSavingPreferences ? translate("Saving...") : translate("Save preferences")}
          </button>
        </form>

        <form className="account-card settings-card" onSubmit={changePassword}>
          <div className="settings-heading">
            <span className="stat-icon green" aria-hidden>
              <LockKeyhole size={19} />
            </span>
            <div>
              <h2>{translate("Password & security")}</h2>
              <p>{translate("Change your password using your current password.")}</p>
            </div>
          </div>
          <label>{translate("Current password")}<input type="password" autoComplete="current-password" value={oldPassword} onChange={(event) => setOldPassword(event.target.value)} required /></label>
          <label>{translate("New password")}<input type="password" autoComplete="new-password" value={newPassword} onChange={(event) => setNewPassword(event.target.value)} minLength={8} required /></label>
          <label>{translate("Confirm new password")}<input type="password" autoComplete="new-password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} minLength={8} required /></label>
          {passwordError ? <p className="form-feedback form-error" role="alert">{translate(passwordError)}</p> : null}
          {passwordChanged ? <p className="form-feedback form-success" role="status">{translate("Password updated successfully.")}</p> : null}
          <button type="submit" className="btn btn-primary" disabled={isChangingPassword}>
            {isChangingPassword ? translate("Updating...") : translate("Change password")}
          </button>
        </form>
      </div>

      <section className="account-card settings-card danger-zone" aria-labelledby="danger-zone-title">
        <div className="settings-heading">
          <span className="stat-icon pink" aria-hidden>
            <Trash2 size={19} />
          </span>
          <div>
            <h2 id="danger-zone-title">{translate("Danger zone")}</h2>
            <p>{translate("Delete your account while preserving your order and support history. You can restore it later by verifying your email.")}</p>
          </div>
        </div>
        <div className="danger-actions">
          <button type="button" className="btn btn-outline" onClick={() => setConfirmLogout(true)}>
            <LogOut size={16} aria-hidden /> {translate("Logout")}
          </button>
          <button
            type="button"
            className="btn btn-danger-outline"
            onClick={() => {
              setDeleteError("");
              setConfirmDelete(true);
            }}
          >
            <Trash2 size={16} aria-hidden /> {translate("Delete account")}
          </button>
        </div>
        {logoutError ? (
          <p className="form-feedback form-error" role="alert">
            {translate(logoutError)}
          </p>
        ) : null}
      </section>

      <Modal
        open={confirmLogout}
        title={translate("Sign out?")}
        onClose={() => setConfirmLogout(false)}
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={() => setConfirmLogout(false)}>
              {translate("Cancel")}
            </button>
            <button type="button" className="btn btn-danger" onClick={handleLogout}>
              {translate("Logout")}
            </button>
          </>
        }
      >
        <p>{translate("You will need to sign in again to access your account.")}</p>
      </Modal>

      <Modal
        open={confirmDelete}
        title={translate("Delete your account?")}
        onClose={closeDeleteModal}
        actions={
          <>
            <button type="button" className="btn btn-outline" onClick={closeDeleteModal} disabled={isDeleting}>
              {translate("Cancel")}
            </button>
            <button type="submit" form="delete-account-form" className="btn btn-danger" disabled={isDeleting}>
              {isDeleting ? translate("Deleting...") : translate("Delete account")}
            </button>
          </>
        }
      >
        <form id="delete-account-form" onSubmit={handleDelete}>
          <p>
            {translate("Your account will be deactivated, and your order history will be preserved. You can restore it later by verifying your email.")}
          </p>
          <label>
            {translate("Current password")}
            <input
              type="password"
              name="currentPassword"
              autoComplete="current-password"
              value={deletePassword}
              onChange={(event) => setDeletePassword(event.target.value)}
              required
              disabled={isDeleting}
            />
          </label>
          <label>
            {translate("Reason (optional)")}
            <textarea
              name="reason"
              value={deleteReason}
              onChange={(event) => setDeleteReason(event.target.value)}
              maxLength={500}
              rows={3}
              disabled={isDeleting}
            />
          </label>
          {deleteError ? (
            <p className="form-feedback form-error" role="alert">
              {translate(deleteError)}
            </p>
          ) : null}
        </form>
      </Modal>
    </AccountPanel>
  );
}
