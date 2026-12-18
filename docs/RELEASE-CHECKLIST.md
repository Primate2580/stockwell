# Stockwell release checklist

Status of the build: every screen in the 13 designs exists and works against a real PostgreSQL database. Three services are **simulated** (payments, email, file storage) and must be replaced before real customers use it.

## 1. Replace the simulated services (blockers)

| Service | Today | Before launch |
|---|---|---|
| Payments | `SimulatedPaymentProvider` always "settles" (a card ending `0002` is declined, for testing). No money moves; refunds are records only. | Implement `PaymentProvider` (`src/server/adapters/types.ts`) for Paystack or Flutterwave, add webhooks, provider refunds, reconciliation. Add an idempotency key to sales (see 2) before taking real money. |
| Email | `SimulatedEmailProvider` writes to the `OutboxEmail` table; read it at `/dev/outbox` (development only). | Implement `EmailProvider` (for example Resend), verify the sending domain (SPF/DKIM), keep `/dev/outbox` disabled in production (it already returns 404). |
| File storage | Product images are saved to local disk (`UPLOAD_DIR`). Disk is **not persistent** on serverless hosts. | Implement the storage adapter for Cloudinary or S3; keep the `/api/files/...` access check or use signed URLs. |

Switching providers is a new adapter class plus the `PAYMENT_PROVIDER` / `EMAIL_PROVIDER` / `STORAGE_PROVIDER` environment variables (`src/lib/env.ts` currently only allows the simulated values; widen the enums when you add a provider).

## 2. Known gaps to close before real money

- **Duplicate-charge protection.** The Charge button locks while a sale is processing, but the server has no idempotency key. Add `Order.idempotencyKey` (unique per business), send one UUID per sale from the browser, and return the existing sale if the key repeats.
- **Rate limiting is in memory** (`src/server/security/rate-limit.ts`): per server instance, reset on restart. Move to a shared store (Redis/Upstash) before running more than one instance.
- **Pending orders** (the 19 in the demo data) show in History but cannot be paid there yet.
- **No automatic notifications** except low-stock alerts raised by sales. Add alerts for other events as needed.
- **Single-branch invitations.** An invitation carries one branch; use Branch access after they join for several.
- **No two-factor authentication or SSO/passkey** (the sign-in screen shows these disabled).
- **No Content-Security-Policy header.** Basic security headers are set in `next.config.ts`; a CSP needs per-request nonces.
- **Expense date filters** use the database server date, not the business time zone.

## 3. Content that must be real

- `src/content/marketing.ts`: placeholder customers, testimonials and metrics are flagged in that file. Replace or remove them.
- `/privacy`, `/terms`, `/security`: draft legal text. Have a lawyer review them, including data protection obligations for the countries you operate in.
- Support email in `src/config/brand.ts` (`support@stockwell.africa`) and the sign-up line "14-day free trial. No card required." (there is no billing system yet).

## 4. Environment variables

| Name | Required | Notes |
|---|---|---|
| `DATABASE_URL` | yes | Pooled Neon connection string (runtime). Keep `sslmode=require`. |
| `DIRECT_URL` | for migrations and seed | Direct Neon connection string. |
| `SESSION_SECRET` | yes | At least 32 random characters (`openssl rand -base64 48`). Changing it signs everyone out and invalidates pending invitations. |
| `APP_URL` | yes | The public https URL; used in invitation emails. |
| `PAYMENT_PROVIDER`, `EMAIL_PROVIDER`, `STORAGE_PROVIDER`, `UPLOAD_DIR` | no | Default to the simulated/local values. |

Never commit `.env`. It is in `.gitignore`.

## 5. Deploying

1. Create the production database (a separate Neon project or branch, never the demo one).
2. `npm ci`, then `npm run db:deploy` to apply migrations. **Do not run `db:seed` in production**: it creates the demo business and demo users with a known password.
3. `npm run build`, then `npm start` (or deploy to your host with the same build command).
4. Sign up through `/sign-up`, verify the email, finish onboarding.
5. Turn on Neon point-in-time recovery and test a restore.
6. Add error monitoring (for example Sentry) and uptime checks.

## 6. Run before every release

```
npm run typecheck
npm run lint
npm test
npm run build
npm audit        # review the findings; do not blindly run "audit fix --force"
```

## 7. Manual test pass (about 30 minutes)

Owner (`adaeze@koraapparel.com`):
- Sign out and in; wrong password shows one generic message; sign up with a new email, read the code at `/dev/outbox`, finish onboarding, see the checklist.
- POS: sell with cash (with change), transfer, card, and a split; try a card ending `0002` (declined, stock restored); apply 5%, 10% and a custom discount; print a receipt; refund one item and check the stock came back.
- Inventory: add a product with two variants and an image; adjust stock up and down; try to remove more than is in stock (refused); transfer between branches; import a CSV; export; check Stock History.
- Overview numbers move after a sale. Payments and Reports match.
- Customers, Suppliers, Expenses, Categories: add, edit, delete; try deleting a customer with sales and a category with products (both refused).
- Staff: invite, change role, branch access, suspend, restore, revoke; you cannot edit yourself or an owner.
- Branches: add one; the headquarters cannot be deactivated; a branch with stock cannot be deactivated.
- Settings: change tax rate and confirm the next sale uses it; the currency is locked after sales; change password.

Cashier (`tolu@koraapparel.com`): lands on POS; cannot open Inventory adjust, Expenses, Staff or Reports; can change own password in Settings; discount above 10% is refused.

Second business: sign up a new account and confirm it sees none of the first business's data (try pasting the other business's URL: it must 404).

## 8. Display rules (from the visual pass)

- Whole naira on dashboards and summary cards (Overview, Inventory, Reports, Branches, Customers, Expenses, Payments cards). Exact amounts (kobo) on receipts, price columns and the Payments transaction table.
- Re-seeding the demo data (`npm run db:reset-demo`, then `npm run db:seed`) moves the demo sales to end today; run it if the Overview chart flat-lines because the demo data is old.
