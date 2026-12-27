"use client";

import { useEffect, useMemo, useState } from "react";
import { Search } from "lucide-react";
import AdminPanel from "@/components/admin/AdminPanel";

interface CustomerAccount {
  website_customer_id: string;
  full_name: string | null;
  email: string | null;
  account_status: "active" | "soft_deleted";
  deleted_at: string | null;
  email_verified_at: string | null;
}

interface CustomerListResponse {
  success: boolean;
  message?: string;
  diagnostic?: string;
  data?: CustomerAccount[];
}

interface ActionResponse {
  success: boolean;
  message?: string;
}

export default function AdminUsersPage() {
  const [customers, setCustomers] = useState<CustomerAccount[]>([]);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(true);
  const [sendingFor, setSendingFor] = useState<string | null>(null);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/customers", {
      cache: "no-store",
      credentials: "same-origin",
    })
      .then(async (response) => {
        const result = (await response.json()) as CustomerListResponse;
        if (!response.ok || !result.success) {
          const message = result.message || "Unable to load customer accounts.";
          throw new Error(
            result.diagnostic ? `${message} (${result.diagnostic})` : message,
          );
        }
        return result;
      })
      .then((result) => {
        if (active) setCustomers(result.data ?? []);
      })
      .catch((loadError: unknown) => {
        if (active) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Unable to load customer accounts.",
          );
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filteredCustomers = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return customers;
    return customers.filter((customer) =>
      `${customer.full_name ?? ""} ${customer.email ?? ""} ${customer.website_customer_id}`
        .toLowerCase()
        .includes(normalized),
    );
  }, [customers, query]);

  async function sendRecoveryEmail(customer: CustomerAccount) {
    const isDeleted = customer.account_status === "soft_deleted";
    const actionText = isDeleted
      ? "Send an account recovery link"
      : "Send a password reset link";
    if (
      sendingFor ||
      !window.confirm(
        `${actionText} to ${customer.email}? ${
          isDeleted
            ? "The account will stay disabled until the customer verifies the email and chooses a new password."
            : ""
        }`,
      )
    ) {
      return;
    }

    setSendingFor(customer.website_customer_id);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/admin/customers", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          website_customer_id: customer.website_customer_id,
        }),
      });
      const result = (await response.json()) as ActionResponse;
      if (!response.ok || !result.success) {
        throw new Error(result.message || "Unable to send the recovery email.");
      }
      setMessage(result.message || "Recovery email sent.");
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : "Unable to send the recovery email.",
      );
    } finally {
      setSendingFor(null);
    }
  }

  return (
    <AdminPanel
      title="Customers"
      description="Review customer accounts and securely start password recovery."
    >
      <p className="admin-alert-info">
        Deleted accounts stay disabled until the customer verifies the recovery email and sets a new password.
      </p>
      {error ? <p className="admin-alert-error" role="alert">{error}</p> : null}
      {message ? <p className="admin-alert-success" role="status">{message}</p> : null}

      <label className="admin-search-field customer-admin-search">
        <Search size={17} aria-hidden="true" />
        <input
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Search customer name, email, or ID"
          aria-label="Search customer accounts"
        />
      </label>

      {loading ? <p role="status">Loading customer accounts...</p> : null}
      {!loading && !error && customers.length === 0 ? (
        <div className="empty-state">
          <h2>No customer accounts found</h2>
          <p>Active and soft-deleted accounts will appear here.</p>
        </div>
      ) : null}
      {!loading && !error && customers.length > 0 && filteredCustomers.length === 0 ? (
        <div className="empty-state"><p>No customers match that search.</p></div>
      ) : null}
      {!loading && filteredCustomers.length > 0 ? (
        <div className="page-card admin-table customer-admin-table">
          <div className="admin-table-row admin-table-head">
            <span>Customer</span>
            <span>Email</span>
            <span>Status</span>
            <span>Deleted</span>
            <span>Account recovery</span>
          </div>
          {filteredCustomers.map((customer) => {
            const isDeleted = customer.account_status === "soft_deleted";
            return (
              <div className="admin-table-row" key={customer.website_customer_id}>
                <span>
                  <strong>{customer.full_name || "Unnamed customer"}</strong>
                  <small>{customer.website_customer_id}</small>
                </span>
                <span>{customer.email || "No email on file"}</span>
                <span>
                  <span className={`customer-account-status${isDeleted ? " is-soft-deleted" : ""}`}>
                    {isDeleted ? "Soft deleted" : "Active"}
                  </span>
                </span>
                <span>
                  {customer.deleted_at
                    ? new Date(customer.deleted_at).toLocaleDateString()
                    : "—"}
                </span>
                <span>
                  <button
                    type="button"
                    className="btn btn-outline"
                    disabled={
                      sendingFor !== null ||
                      !customer.email ||
                      !customer.email_verified_at
                    }
                    title={
                      !customer.email_verified_at
                        ? "A verified email is required."
                        : undefined
                    }
                    onClick={() => void sendRecoveryEmail(customer)}
                  >
                    {sendingFor === customer.website_customer_id
                      ? "Sending..."
                      : isDeleted
                        ? "Send recovery email"
                        : "Send password reset"}
                  </button>
                </span>
              </div>
            );
          })}
        </div>
      ) : null}
    </AdminPanel>
  );
}
