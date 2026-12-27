# Customer Soft Account Deletion & Email-Verified Reactivation — Backend Team Handoff

**Project:** Smart Apparel Solutions Storefront (`smart-apperal.up.railway.app`) & eTech SmartStock Cloud  
**Database:** Shared Supabase PostgreSQL (`public.website_customers`, `auth.users`)  
**Supabase Migration File:** `supabase/migrations/20261217010000_customer_soft_delete_and_reactivation.sql`

---

## 1. Objective & Product Rules

1. **Soft-Delete Only (Zero Data Loss):**
   - Customers can delete their own account at any time from `/account/settings` (Danger Zone).
   - **Never** hard-delete rows in `auth.users`, `public.website_customers`, `website_orders`, `website_order_items`, `customer_addresses`, `customer_wishlist_items`, `quotations`, or `inquiries`.
   - All historical customer records remain linked to their `website_customer_id` so financial, warranty, order, and support history stays intact.
2. **Immediate Lockout:**
   - Once soft-deleted, the customer is logged out across all devices, their old password is invalidated, and all RLS-protected tables immediately deny access (`custom_access_token_hook` stamps `account_kind = 'none'`).
3. **Email-Verified Reactivation:**
   - If a soft-deleted customer later attempts to register again with the same email (or requests account restoration), the backend **must not** create a duplicate account and **must not** reactivate the account before verifying email ownership.
   - After verifying email ownership via Supabase Auth and setting a new password, the original `website_customers` row is restored to `active`, giving the customer back their full account and history.
4. **Duplicate Email Prevention (Active Accounts):**
   - If an email already belongs to an `active`, `pending_verification`, or `staff` account, registration must be blocked with HTTP `409` and `"This email is already registered. Please sign in instead."`

---

## 2. Prerequisites — Supabase Database Migration

Run `supabase/migrations/20261217010000_customer_soft_delete_and_reactivation.sql` in **Supabase Dashboard → SQL Editor** before deploying backend endpoints.

### What the migration adds/updates
- **Columns on `public.website_customers`:** `deleted_reason text`, `reactivated_at timestamptz` (uses existing `deleted_at timestamptz` and `account_status text`).
- **Status constraint on `public.website_customers.account_status`:** Adds `'soft_deleted'` alongside `'pending_verification'`, `'active'`, `'suspended'`, `'deletion_pending'`, `'anonymized'`.
- **Audit event constraint on `public.customer_account_audit_events.event_type`:** Adds `'account_soft_deleted'`, `'reactivation_requested'`, `'account_reactivated'`.
- **Hardened `public.custom_access_token_hook(event jsonb)`:** Requires `wc.account_status = 'active' AND wc.deleted_at IS NULL AND wc.email_verified_at IS NOT NULL`. Any soft-deleted user receives `account_kind = 'none'`.
- **RPCs:**
  | Function | Callable By | Purpose |
  | --- | --- | --- |
  | `public.soft_delete_customer_account(p_reason text)` | `authenticated`, `service_role` | Marks current customer `soft_deleted`, sets `deleted_at`, revokes `customer_auth_sessions`, writes audit event |
  | `public.get_customer_email_lifecycle_status(p_email text)` | **`service_role` ONLY** | Returns `'available' \| 'active' \| 'pending_verification' \| 'soft_deleted' \| 'suspended' \| 'staff'` |
  | `public.reactivate_soft_deleted_customer(p_full_name text, p_phone text)` | `authenticated`, `service_role` | Verifies `auth.users.email_confirmed_at IS NOT NULL`, restores `active` status, clears `deleted_at`, cancels open deletion requests, writes audit event |

### Supabase Auth URL Configuration
Ensure the following URL is present in **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs**:
- `https://smart-apperal.up.railway.app/account/restore` (covered if `https://smart-apperal.up.railway.app/**` is already added)

> **Important:** Do **NOT** call `auth.admin.updateUserById(uid, { ban_duration: ... })` on soft delete. Supabase blocks password recovery and email OTP delivery for banned users, which would prevent reactivation. Password scrambling + session revocation + `account_status = 'soft_deleted'` + `custom_access_token_hook` provides full lockout while keeping email verification functional.

---

## 3. Required Backend Endpoints

All routes below live on the storefront server (same-origin BFF). Never expose `SUPABASE_SERVICE_ROLE_KEY` to the browser.

---

### 3.1. Soft-Delete Customer Account

**Endpoint:** `POST /api/account/delete`  
**Auth:** Verified active customer session required (cookie/bearer JWT) + CSRF protection  

#### Request Body
```json
{
  "currentPassword": "string (required)",
  "reason": "string (optional, max 500 chars)"
}
```

#### Server Steps
1. Validate active customer session (`userSupabase.auth.getUser()`). If unauthenticated, return `401`.
2. Re-verify `currentPassword` using a disposable anon Supabase client (`signInWithPassword({ email: user.email, password: currentPassword })`).
   - If password verification fails, return `400`:
     ```json
     { "success": false, "code": "INVALID_PASSWORD", "message": "Current password is incorrect." }
     ```
3. Call the DB RPC as the authenticated user:
   ```ts
   const { data, error } = await userSupabase.rpc("soft_delete_customer_account", {
     p_reason: typeof reason === "string" ? reason.trim().slice(0, 500) : null,
   });
   ```
   - If RPC fails, return `400` or `500` without clearing the session.
4. Using the authenticated user's server client:
   - **Scramble password** so the old password can no longer authenticate:
     ```ts
     import crypto from "node:crypto";
     const scrambledPassword = crypto.randomBytes(32).toString("hex") + "Aa1!";
     await userSupabase.auth.updateUser({
       password: scrambledPassword,
     });
     ```
   - **Revoke all sessions globally:**
     ```ts
     await userSupabase.auth.signOut({ scope: "global" });
     ```
   These self-account operations use the verified customer's JWT and do not require a service-role key.
5. Clear all auth/session cookies on the HTTP response.

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Your account has been deleted. Your order history is preserved, and you can restore your account anytime by verifying your email."
}
```

---

### 3.2. Register Route Update (Duplicate Check + Soft-Deleted Reactivation Trigger)

**Endpoint:** `POST /api/auth/register`  
**Auth:** Public (apply rate limit + CAPTCHA if enabled)

#### Request Body
```json
{
  "fullName": "Jane Doe",
  "email": "jane@example.com",
  "phone": "0771234567",
  "password": "StrongPassword123!"
}
```

#### Server Steps
1. Validate inputs (`fullName`, `email`, `phone`, `password`). Normalize `cleanEmail = email.trim().toLowerCase()`.
2. Call the **server-only** lifecycle RPC using `supabaseAdmin` (`service_role`):
   ```ts
   const { data: lifecycle, error: lifecycleErr } = await supabaseAdmin.rpc(
     "get_customer_email_lifecycle_status",
     { p_email: cleanEmail }
   );
   ```
3. Branch strictly on `lifecycle?.status`:
   - **`active` | `pending_verification` | `staff`:**
     Return `409 Conflict`:
     ```json
     {
       "success": false,
       "code": "EMAIL_EXISTS",
       "message": "This email is already registered. Please sign in instead."
     }
     ```
   - **`suspended`:**
     Return `403 Forbidden`:
     ```json
     {
       "success": false,
       "code": "ACCOUNT_SUSPENDED",
       "message": "This account is suspended. Please contact support."
     }
     ```
   - **`soft_deleted`:**
     - Apply rate limit: **max 3 reactivation emails per hour per email and per IP**.
     - Trigger Supabase Auth recovery/verification email (using anon client):
       ```ts
       await supabaseAnon.auth.resetPasswordForEmail(cleanEmail, {
         redirectTo: "https://smart-apperal.up.railway.app/account/restore",
       });
       ```
     - Optionally record `'reactivation_requested'` in `public.customer_account_audit_events`.
     - Return `200 OK`:
       ```json
       {
         "success": true,
         "code": "REACTIVATION_REQUIRED",
         "message": "We found a previously deleted account for this email. We sent a verification link to your inbox to restore your account."
       }
       ```
   - **`available`:**
     - Proceed with standard `supabase.auth.signUp(...)` with `emailRedirectTo: "https://smart-apperal.up.railway.app/login"` and check both `signUpError` and `data?.user?.identities?.length === 0` as a fallback guard.

---

### 3.3. Dedicated Reactivation Email Request Endpoint (Optional — for Login/Restore Page)

**Endpoint:** `POST /api/account/reactivate/request`  
**Auth:** Public (rate-limited: **3 requests / hour per email & IP**)

#### Request Body
```json
{
  "email": "jane@example.com"
}
```

#### Server Steps
1. Normalize `cleanEmail = email.trim().toLowerCase()`.
2. Call `supabaseAdmin.rpc("get_customer_email_lifecycle_status", { p_email: cleanEmail })`.
3. Only if `lifecycle?.status === "soft_deleted"`, call:
   ```ts
   await supabaseAnon.auth.resetPasswordForEmail(cleanEmail, {
     redirectTo: "https://smart-apperal.up.railway.app/account/restore",
   });
   ```
4. Return a generic `200 OK` so unauthenticated callers cannot probe emails via this endpoint:
   ```json
   {
     "success": true,
     "message": "If a deleted account exists for this email, a restoration link has been sent to your inbox."
   }
   ```

### 3.3.1. Admin-Initiated Recovery

**Endpoints:** `GET` and `POST /api/admin/customers`
**Auth:** Supabase staff session (`app_metadata.account_kind = 'staff'`)

- `GET` lists active and soft-deleted customer accounts for the admin Customers screen.
- `POST` accepts a `website_customer_id` and sends a recovery email to that customer's verified address.
- Sending the email does **not** change `account_status`. A soft-deleted account stays disabled until the customer opens the recovery link, sets a new password, and the authenticated reactivation RPC succeeds.
- Active customers can also receive a password-reset email from this screen.

---

### 3.4. Complete Account Reactivation (After Email Verification)

**Endpoint:** `POST /api/account/reactivate`  
**Auth:** Verified Supabase recovery session (obtained after clicking the email link on `/reset-password` and exchanging the PKCE `?code=...` via `/auth/callback`)

#### Request Body
```json
{
  "newPassword": "NewStrongPassword123!"
}
```

#### Server Steps
1. Validate the recovery session (`userSupabase.auth.getUser()`). Verify `user.email_confirmed_at` is non-null. If missing/invalid, return `401`.
2. Validate `newPassword` against the storefront password policy.
3. Update the user's password in Supabase Auth:
   ```ts
   const { error: pwError } = await userSupabase.auth.updateUser({
     password: newPassword,
   });
   if (pwError) {
     return NextResponse.json({ success: false, message: pwError.message }, { status: 400 });
   }
   ```
4. Call the reactivation RPC as the authenticated user:
   ```ts
   const { data, error: reactivateErr } = await userSupabase.rpc(
     "reactivate_soft_deleted_customer",
     {
       p_full_name: customer.full_name,
       p_phone: customer.phone,
     }
   );
   if (reactivateErr) {
     return NextResponse.json(
       { success: false, message: "Unable to restore account. Please contact support." },
       { status: 400 }
     );
   }
   ```
5. **Critical:** Refresh the session (`await userSupabase.auth.refreshSession()`) and set the updated session cookies on the response.
   - Refreshing triggers `public.custom_access_token_hook`, which now sees `account_status = 'active'` and `deleted_at IS NULL`, issuing a fresh JWT stamped with `account_kind: 'customer'` and `website_customer_id`.
6. If the customer row is already `active` with `deleted_at IS NULL`, update the password and refresh the session without calling the reactivation RPC. This supports accounts already restored by an administrator.

#### Success Response (`200 OK`)
```json
{
  "success": true,
  "message": "Your account has been restored.",
  "data": {
    "website_customer_id": "...",
    "reactivated_at": "2026-12-17T10:30:00Z"
  }
}
```

---

## 4. Frontend Integration Summary

| Screen | Change |
| --- | --- |
| `/account/settings` (Danger zone) | Replace the `"Account deletion is unavailable"` stub with a confirmation modal asking for `currentPassword` (and optional reason) calling `POST /api/account/delete`. On `200`, clear local client state and redirect to `/login?deleted=1`. |
| `/admin/users` | List active and soft-deleted customers. Staff can send a recovery email; this does not activate a deleted account before the customer verifies and sets a new password. |
| `/register` | Route submission through `POST /api/auth/register`. Show inline error on `409 EMAIL_EXISTS`. Show restoration inbox instructions on `200 REACTIVATION_REQUIRED`. |
| `/reset-password` | Exchanges the recovery code through `/auth/callback`, collects a new password, and submits to `POST /api/account/reactivate`. |

---

## 5. Security Checklist

- [ ] `public.get_customer_email_lifecycle_status` is granted **ONLY** to `service_role` (verified: `has_function_privilege('anon', ...)` and `has_function_privilege('authenticated', ...)` both return `false`).
- [ ] `POST /api/account/delete` requires current password verification and active session + CSRF token.
- [ ] Password is scrambled on soft delete and all Supabase Auth sessions are globally revoked.
- [ ] `auth.users` is **not** banned so recovery/verification email delivery continues to work for reactivation.
- [ ] Reactivation **always** requires email verification first; submitting a soft-deleted email on `/register` never logs the caller in or exposes profile/order data.
- [ ] Rate limiting is enforced on `/api/auth/register` and `/api/account/reactivate/request` (max 3 emails/hour per email & IP).
- [ ] Never log passwords, tokens, or raw phone numbers in server logs.

---

## 6. QA & Verification Test Cases

1. **Soft Delete Flow:**
   - Log in as a test customer with existing orders, saved addresses, wishlist items, and inquiries.
   - Go to `/account/settings` → Danger zone → Delete account → enter wrong password → verify blocked (`400`).
   - Enter correct password → confirm → verify `200`, immediate sign-out, cookies cleared.
   - Verify in DB: `website_customers.account_status = 'soft_deleted'`, `deleted_at IS NOT NULL`, and all orders/addresses/wishlist/inquiries still exist.
2. **Post-Delete Lockout:**
   - Attempt to log in with the old password → must fail.
   - Attempt to reuse an old access token against `/api/orders` or Supabase RLS tables → must be denied.
3. **Duplicate Registration (Active Email):**
   - Try to register with an active customer email → must return `409` (`"This email is already registered. Please sign in instead."`).
4. **Re-Registration / Account Retrieval (Soft-Deleted Email):**
   - Try to register with the soft-deleted customer's email → verify no duplicate row is created, response is `REACTIVATION_REQUIRED`, and verification email arrives in inbox.
   - Click the email link → lands on `/reset-password` → set new password → submit.
   - Verify `website_customers.account_status = 'active'`, `deleted_at IS NULL`, `reactivated_at IS NOT NULL`.
   - Verify customer is logged in and can see all previous orders, saved addresses, wishlist items, quotations, and inquiries.
5. **Suspended Account Protection:**
   - Manually set a test account to `account_status = 'suspended'`.
   - Attempt registration or reactivation → must stay blocked (`403` / RPC rejects).
