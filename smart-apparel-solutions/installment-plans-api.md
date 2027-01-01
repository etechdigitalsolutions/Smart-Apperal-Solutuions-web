# API Contract: Installment Plans & Margin-Based Discounts (Storefront Frontend)

> Smart Apparel Solutions / eTech SmartStock — Supabase REST & RPC Contract

## 1. Base Configuration

| Item | Value |
|---|---|
| Supabase REST Base | `https://gwnmblepsamxxemnckgl.supabase.co/rest/v1` |
| Public Storage Base | `https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/` |
| Auth (Storefront Read) | `apikey: <SUPABASE_ANON_KEY>` |
| Base Retail Price Source | `public.batches.retail_price` (Item Master stays untouched) |

---

## 2. Pricing Formula (Margin-Based Discount)

For every installment tenure (`months`), **`discount_percent` (0–100%) is applied ONLY to the profit margin** (`retail_price − purchase_price`), never to the full retail price:

```text
margin          = max(0, retail_price - purchase_price)
discount_amount = round(margin * (discount_percent / 100), 2)
net_total       = max(purchase_price, round(retail_price - discount_amount, 2))
down_payment    = round(net_total * (min_down_payment_percent / 100), 2)
financed_amount = round(net_total - down_payment, 2)
monthly_amount  = round(financed_amount / months, 2)
```

### Example (`Test Item01`: Retail `Rs. 3,000`, Buy `Rs. 2,000` → Margin `Rs. 1,000`)

| Months | `discount_percent` (of margin) | `discount_amount` | `net_total` | `monthly_amount` (0% down) |
|---:|---:|---:|---:|---:|
| 3 mo | `50%` | `Rs. 500.00` | **`Rs. 2,500.00`** | **`Rs. 833.33 / mo`** |
| 6 mo | `25%` | `Rs. 250.00` | **`Rs. 2,750.00`** | **`Rs. 458.33 / mo`** |
| 12 mo | `0%` | `Rs. 0.00` | **`Rs. 3,000.00`** | **`Rs. 250.00 / mo`** |

> **Security Note:** Never expose `purchase_price` (buy/cost price) directly to anonymous storefront clients. Use the RPC below (Section 3) so PostgreSQL computes `net_total`, `discount_amount`, and `monthly_amount` server-side and returns **only public-safe fields**.

---

## 3. Recommended Endpoint — Server-Computed Public RPC (`get_public_installment_plans`)

### SQL Function to Add in Supabase (run once in SQL Editor)

```sql
CREATE OR REPLACE FUNCTION public.get_public_installment_plans()
RETURNS TABLE (
  item_id                  text,
  item_code                text,
  name                     text,
  category_name            text,
  image_url                text,
  available_qty            numeric,
  retail_price             numeric,
  max_months               integer,
  min_down_payment_percent numeric,
  display_order            integer,
  tiers                    jsonb
)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public, pg_catalog
AS $$
  WITH batch_stats AS (
    SELECT
      b.item_id::text AS item_id,
      SUM(b.current_qty) AS avail_qty,
      MAX(b.purchase_price) AS buy_price,
      (ARRAY_AGG(b.retail_price ORDER BY b.received_date DESC, b.batch_id DESC))[1] AS retail_price
    FROM public.batches b
    WHERE b.current_qty > 0
      AND lower(coalesce(b.status, 'active')) NOT IN ('cancelled', 'canceled')
      AND (b.expiry_date IS NULL OR b.expiry_date >= current_date)
    GROUP BY b.item_id::text
  )
  SELECT
    p.item_id,
    wc.item_code::text,
    wc.name::text,
    wc.category_name::text,
    wc.image_url::text,
    bs.avail_qty,
    bs.retail_price,
    p.max_months,
    p.min_down_payment_percent,
    p.display_order,
    COALESCE(
      (
        SELECT jsonb_agg(
          jsonb_build_object(
            'months', t.months,
            'discount_percent', t.discount_percent,
            'discount_amount', calc.disc_amt,
            'net_total', calc.net_total,
            'down_payment', calc.down_pmt,
            'financed_amount', calc.financed,
            'monthly_amount', calc.monthly
          ) ORDER BY t.months ASC
        )
        FROM public.installment_plan_tiers t
        CROSS JOIN LATERAL (
          SELECT
            GREATEST(0, bs.retail_price - COALESCE(bs.buy_price, 0)) AS margin
        ) m
        CROSS JOIN LATERAL (
          SELECT
            round(m.margin * (t.discount_percent / 100.0), 2) AS disc_amt
        ) d
        CROSS JOIN LATERAL (
          SELECT
            d.disc_amt,
            GREATEST(COALESCE(bs.buy_price, 0), round(bs.retail_price - d.disc_amt, 2)) AS net_total
        ) n
        CROSS JOIN LATERAL (
          SELECT
            n.disc_amt,
            n.net_total,
            round(n.net_total * (p.min_down_payment_percent / 100.0), 2) AS down_pmt,
            round(n.net_total - round(n.net_total * (p.min_down_payment_percent / 100.0), 2), 2) AS financed,
            round((n.net_total - round(n.net_total * (p.min_down_payment_percent / 100.0), 2)) / t.months, 2) AS monthly
        ) calc
        WHERE t.item_id = p.item_id
          AND t.months <= p.max_months
      ),
      '[]'::jsonb
    ) AS tiers
  FROM public.installment_plan_items p
  JOIN batch_stats bs ON bs.item_id = p.item_id
  LEFT JOIN public.web_catalogue wc ON wc.item_id::text = p.item_id
  WHERE p.is_active = true
    AND bs.avail_qty > 0
    AND bs.retail_price > 0
  ORDER BY p.display_order ASC, p.item_id ASC;
$$;

REVOKE ALL ON FUNCTION public.get_public_installment_plans() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_public_installment_plans() TO anon, authenticated;
```

### Request (PostgREST RPC)

```http
POST /rest/v1/rpc/get_public_installment_plans
apikey: <SUPABASE_ANON_KEY>
Content-Type: application/json

{}
```

### Example Response (`200 OK`)

```json
[
  {
    "item_id": "ITEM000513",
    "item_code": "ITEM000513",
    "name": "Test Item01",
    "category_name": "Sewing Machines",
    "image_url": "https://gwnmblepsamxxemnckgl.supabase.co/storage/v1/object/public/website-images/products/ITEM000513/main.webp",
    "available_qty": 4.5,
    "retail_price": 3000.00,
    "max_months": 12,
    "min_down_payment_percent": 0.00,
    "display_order": 0,
    "tiers": [
      {
        "months": 3,
        "discount_percent": 50.00,
        "discount_amount": 500.00,
        "net_total": 2500.00,
        "down_payment": 0.00,
        "financed_amount": 2500.00,
        "monthly_amount": 833.33
      },
      {
        "months": 6,
        "discount_percent": 25.00,
        "discount_amount": 250.00,
        "net_total": 2750.00,
        "down_payment": 0.00,
        "financed_amount": 2750.00,
        "monthly_amount": 458.33
      },
      {
        "months": 12,
        "discount_percent": 0.00,
        "discount_amount": 0.00,
        "net_total": 3000.00,
        "down_payment": 0.00,
        "financed_amount": 3000.00,
        "monthly_amount": 250.00
      }
    ]
  }
]
```

---

## 4. Alternative Direct REST Query (without RPC)

Returns only active installment configs and tenure tiers (no pricing math or cost data):

```http
GET /rest/v1/installment_plan_items?select=item_id,max_months,min_down_payment_percent,display_order,installment_plan_tiers(months,discount_percent)&is_active=eq.true&order=display_order.asc
apikey: <SUPABASE_ANON_KEY>
```

> **Recommended:** Prefer `POST /rest/v1/rpc/get_public_installment_plans` so `discount_amount`, `net_total`, and `monthly_amount` are computed securely on the server without exposing `purchase_price`.

---

## 5. Frontend Display Rules

1. **Installment Section Visibility:** Hide the Installments section if the response array is `[]`.
2. **Product Card:**
   - Show product image (`image_url`), name, normal price (`retail_price`), and lowest monthly badge: e.g., **"From Rs. 250.00 / mo"**.
   - Show max tenure badge: e.g., **"Up to 12 months"**.
3. **Tenure Selector (Product Detail / Modal):**
   - Render chips/buttons from `product.tiers` sorted by `months ASC`.
   - When customer picks a tenure (e.g., `3 months`):
     - If `tier.discount_amount > 0`: show **`~~Rs. 3,000.00~~ Rs. 2,500.00`** + **`Save Rs. 500.00`**.
     - If `tier.down_payment > 0`: show **`Down payment: Rs. X`**.
     - Show **`Monthly installment: Rs. {tier.monthly_amount} × {tier.months} months`**.
4. **Product Eligibility:** Only items returned by the endpoint support installments; do not show an installment option for products absent from the list.

---

## 6. TypeScript Interfaces

```ts
export interface PublicInstallmentTier {
  months: number;
  discount_percent: number; // % of margin applied (internal reference)
  discount_amount: number;  // Exact LKR savings
  net_total: number;        // Final discounted total (never below buy price)
  down_payment: number;
  financed_amount: number;
  monthly_amount: number;
}

export interface PublicInstallmentProduct {
  item_id: string;
  item_code: string;
  name: string;
  category_name: string | null;
  image_url: string | null;
  available_qty: number;
  retail_price: number;
  max_months: number;
  min_down_payment_percent: number;
  display_order: number;
  tiers: PublicInstallmentTier[];
}

export function getLowestMonthlyOption(product: PublicInstallmentProduct): PublicInstallmentTier | null {
  if (!product.tiers || product.tiers.length === 0) return null;
  return [...product.tiers].sort((a, b) => a.monthly_amount - b.monthly_amount)[0];
}
```
