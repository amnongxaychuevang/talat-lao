# Super E-commerce — Developer & Agent Guide

Online shop and back office, selling in Lao kip to customers in Laos. Built in the same format as
`../smart school`: Clean Architecture on both sides. Deploying: see [DEPLOY.md](DEPLOY.md) (Lao).

## 1. Stack

* **Backend**: Node 22, Express 5, TypeScript, Prisma 5 (MySQL 8), Zod, JWT (15-min access + rotated refresh tokens), Vitest.
* **Frontend**: Nuxt 4 (`app/` srcDir), Vue 3, Pinia, Tailwind, @nuxtjs/i18n — **Lao (default) and English**.
  The browser's language is ignored (`detectBrowserLanguage: false`); a visitor's own choice is kept in the `lang` cookie.
* **Money** is Lao kip (₭, `f.money`). Shop days follow UTC+7 (same clock in Vientiane and Bangkok); the DB stores UTC.
* **Addresses** are Lao only, like security-guard: province → district from the lists (`provinces` /
  `districts`, 18 / 148, copied as-is from security-guard into `prisma/data/lao-addresses.json`), village typed in.
  `domain/address.ts` writes the parcel line (the frontend copy in `domain/models/Address.ts` must stay the same).
* **Options any shop may leave off**: product `brand` (shop filter appears only when some product has one) and
  `tracksExpiry` per product (receiving lines then need an expiry date; the shelf by lot is derived FEFO in
  `domain/expiry.ts`, so sales/cancels/edits never touch lots; the menu entry shows only when some product tracks it).
* **Couriers** (enum): Anousith, HAL, Mixay, pickup (pickup only from the back office POS).

## 2. Roles

| Role | Sees / does |
| :--- | :--- |
| guest | shop, cart, checkout without an account, track an order by number + phone |
| `customer` | the same with saved address, own step prices, own order history; never cost. Stock numbers only on the product page (pieces left per variant, also for guests) |
| `employee` | sales desk: bills, POS, customers + their prices, stock in / adjustments and expenses (wait for admin); no cost, no money reports |
| `pack_team` | only bills an admin sent to packing, no money; marks packed / shipped / pack failed |
| `admin` | everything: cost, approvals, confirming bills to packing, deleting, banning anyone, reports, exports |

## 3. Directory map

```text
backend/src/
├── domain/                 # Pure business rules. No Prisma, no Express.
│   ├── interfaces/         # I*Repository contracts the use-cases depend on; Tx = opaque transaction
│   ├── orderRules.ts       # statuses, who may move a bill where, totals, profit, who may see a bill
│   ├── pricing.ts          # step prices per customer
│   ├── stockCost.ts        # weighted-average cost, receiving-bill cost, adjustment checks
│   ├── shipping.ts, shopTime.ts, money.ts, address.ts, roles.ts, errors.ts, productGroups.ts
│   └── *.test.ts           # unit tests sit next to the rule they test
├── application/
│   ├── use-cases/{auth,orders,stock}/   # workflows that change several things at once
│   └── presenters/         # what each role is allowed to see of a record (cost, stock, money)
├── infrastructure/
│   ├── repositories/       # every Prisma query; default-exported singletons implementing I*Repository
│   ├── web/ExpressRouter.ts   # all routes + role guards in one place
│   ├── realtime/           # live order stream (SSE) + orderNotifier: call orderChanged() after every bill change
│   │                       #   audit() also sends a "work" event (area = entity type) to other sales-desk pages;
│   │                       #   pages follow with onLiveWork([areas], load) / onOrderActivity(load)
│   ├── push/               # Web Push to customers' phones (VAPID keys in .env; off without them)
│   ├── storage/ (photos resized to WebP), payments/ (slip check: staff), export/ (xlsx), database/
└── interfaces/
    ├── controllers/        # parse request → use-case or repository → presenter → response; audit log
    ├── middlewares/        # auth, validation, upload, error handler
    └── validators/schemas.ts   # Zod

frontend/app/
├── domain/models/          # types + constants per area: Catalog, Order, Stock, Expense, User, Report…
├── infrastructure/api/     # one *Repository per area; the only code that calls the API
├── application/stores/     # Pinia: auth, cart
├── composables/            # useFormat, useSearch, useServerExport, useOrderAlerts…
├── components/             # shared UI; admin/, shop/, charts/, layout/
├── pages/                  # shop (/), /account/*, back office /admin/*
└── layouts/                # default (shop), admin (back office)
```

## 4. Rules (must follow)

1. **Domain has no dependencies.** Never import Prisma, Express or anything in `infrastructure/` into `src/domain/`.
2. **Use-cases depend on the domain only.** They take `I*Repository` interfaces in their constructor, never a concrete
   repository or Prisma. A workflow that touches several tables (approve a stock bill, edit a bill, take payment)
   is a use-case, run through `repository.transaction()`.
3. **Repositories only read and write.** Business decisions (who may, how much, what it costs) belong to the domain
   or a use-case; a repository may still guard a write atomically (e.g. "only if still pending", "only if enough stock").
4. **Controllers stay thin**: `try { … res.json({ success, data }) } catch (e) { next(e) }`, plus an explicit
   `audit(req, …)` for every change. Errors are `fail(message, status)` from `domain/errors`.
5. **Role visibility goes through presenters.** Cost and profit only for admin; stock numbers for customers/guests only on the product page (`presentShelfStock`);
   no money at all for the pack team.
6. **Frontend pages never call the API directly** — always through `infrastructure/api/*Repository`.
   Shared UI is a component, never re-typed per page: every search box is `<SearchInput>` (`block` for full width;
   @focus / @keydown pass through to the input), back arrows are `<BackButton>`, passwords `<PasswordInput>`.
7. **No hardcoded text.** Every UI string is an i18n key present in both `i18n/locales/lo.json` and `en.json`.
   Excel exports take column headers in both languages (`L('ລາວ', 'English')`).
8. **Exports** are built by the backend: `GET /<resource>/export`, admin only, written to the audit log.
9. **Schema changes go through migrations**: `npm run db:migrate:dev -- --name <what>` and commit
   `prisma/migrations`. Never `db push` against a real database. The container runs `prisma/migrate-safe.ts` on
   start (empty DB → migrations; a pre-2026-11-28 `db push` DB → converted once to the baseline; then `migrate deploy`).
   `prisma/legacy-baseline.prisma` exists only for that conversion: never edit it.
10. **Shop isolation (marketplace).** Every shop-owned row has a required `shopId`. Back-office rights come only from an
   active `ShopMember` of an open shop (`req.user.shopId/shopRole/memberships`); the account-wide `employee` /
   `pack_team` role alone opens nothing. Scope every back-office query with `shopIdOf(req)` (undefined only for the
   platform admin = all shops; anyone else without a shop is refused) and check `record.shopId` on every `:id`
   route (another shop's record answers 404). Use `roleInShop(req, shopId)` for rights in a *given* shop, and judge
   staff rights over a product or bill by *its* shop (`roleOf` in ProductController, `roleOverOrder` in
   OrderController): a shop owner elsewhere is a plain customer. Lines of a bill, stock bill, adjustment or PO may only
   name that shop's products. `test/api/shopIsolation.test.ts` attacks these rules; extend it with new routes.

11. **Sign-in and sessions.** Every sign-in goes through `application/use-cases/auth/session.ts` (openSession /
   finishSignIn): one refresh-token session per device, its id (`sid`) in the access token, checked on every request,
   so signing a device out works at once. Only `decodeAccessToken` may accept a JWT as a sign-in (tokens with a
   `purpose` — password reset, two-step ticket — never). Accounts with two-step sign-in (TOTP, `TwoFactorUseCase`)
   get a 5-minute ticket after the password / Google / Facebook step. TOTP secrets are encrypted with
   `DATA_ENCRYPTION_KEY` (never change it in production). Every attempt is recorded in `login_events`.
12. **Trust & safety** (`modules/trust`, rules in `domain/disputes.ts`): a never-opened shop needs an approved owner
   identity check (KYC, private pictures) before the platform admin opens it; shop reviews come only from buyers of
   delivered bills; anyone may report a product, a take-down sets `products.blocked_at` and the shop cannot re-list it;
   order complaints are a customer ↔ shop thread, either side may escalate, only the customer (satisfied) or the platform
   admin (decision) closes one — the platform admin is never the shop's side in a complaint.

## 5. Business decisions (agreed defaults)

* **Marketplace money**: customers pay each shop directly (its own `payment_settings` row, id = shopId; never another
  shop's account as a fallback). The platform earns from **shop packages** (`modules/billing`, `domain/shopPlans.ts`):
  a new shop gets a free trial (`platform_billing.trial_days`, default 90) when the platform admin opens it; packages
  (months + price, set by the platform admin) are paid by transfer + slip and approved by the platform admin, which
  moves `shops.plan_ends_at`. After the end the shop front hides the shop and refuses orders; its back office stays
  open so it can renew. No commission (`shops.commission_rate` is unused).
* **Checkout across shops**: one request, one bill per shop in one transaction (all or none). A coupon belongs to one
  shop and only discounts that shop's bill; points are spent bill by bill; each bill pays its own shipping.

* Stock is reserved when an order is created and returned when it is cancelled or deleted.
* Cost is the weighted average of shelf stock and each approved receiving bill; each order line keeps the cost it sold at.
* Shipping = base fee + extra per piece × (pieces − 1), per courier, editable by admin.
* Profit per bill excludes shipping. Freebie / claim lines are not charged.
* Slips: duplicates are always refused (image hash). Lao banks have no public slip-checking service, so staff
  accept or reject each slip; a future provider plugs in through `ISlipVerifier`.

* **Sales tools** (`modules/sales`, `domain/deals.ts`): "buy X get Y free" deals make the cheapest pieces free, per
  shop bill, a product in one running deal at a time (stored on the order as `deal_discount`/`deal_name`, inside
  `discount`). Flash sale = a promo price ending within 48 h (`FLASH_SALE_HOURS`, frontend only). Facebook Lives have
  a line-up of codes (A1, A2…) and optional Live prices; "CF A1 x2" uses the shop's Live that is on air; CF orders
  carry `source = facebook_cf` + `live_id` for the CF → paid report. "Bought together" = co-occurrence in paid
  orders of the last 180 days, else same shop + category.
* **Invoices**: `/invoice/:id` (A4, buyer or shop staff). VAT-registered shops (`shops.vat_registered`, `tax_id`)
  print a tax invoice with 10 % VAT taken out of prices that include it; amount in Lao words (`domain/models/Invoice.ts`).
  Not a certified e-invoice: confirm the official format with the tax office before relying on it.
* **PWA**: `public/sw.js` caches only build files and icons, never pages or `/api`; `public/offline.html` when offline.
* **Closing an account**: customers only (`domain/accountDeletion.ts`, `POST /auth/delete-account`): typed username +
  password (none for Google/Facebook sign-ups). Personal data and what only they use are removed, the row stays as
  `deleted_<id>` (inactive) so bills, reviews and chats keep their links. Staff and shop members are refused.
* **Policy pages**: the seed drafts terms / privacy / returns / sellers **unpublished** and only when missing
  (`prisma/data/legal-drafts.ts`); the platform admin edits and publishes them in /admin/settings/pages.
* **Community** (`modules/community`, rules in `domain/community.ts`): customers follow shops (`shop_follows`) and get a
  push when a followed shop's Live first goes on air; product questions (`product_questions`) are public once answered,
  visible only to the asker before that, answered by that shop's staff (/admin/questions), hidden by its admin;
  max 10 questions per account per day. Delivered bills of signed-in customers get one review invitation
  (push + e-mail) 3–30 days after shipping (`orders.review_invited_at`, job `review_invites`); bills shipped before
  the feature were marked as invited by the migration.
* **Facebook comments**: Facebook sends comment (feed) webhooks only to Live apps, so the job `facebook_comments`
  also reads the latest posts of every connected page every 20 s (`domain/facebookComments.ts`). Webhook and poller
  share `FacebookCommentHandler.answerComment`, which claims the comment in `fb_handled_comments` first: each comment
  is answered once. Messenger chats come by webhook only.
* UI: icons only (`AppIcon`), no emoji except inside WhatsApp message texts. A scroll box (`overflow-x-auto`) holding
  `sr-only` text must be `relative`, or the hidden text escapes it and widens the phone viewport.
* Not built (on purpose): courier APIs (wait for real customers), automatic WhatsApp messages (paid Meta API; staff
  use the WhatsApp template button), SMS OTP (no gateway budget).

## 6. Commands

```bash
# backend/
npm run dev              # API on :4000 with reload
npm test                 # Vitest (domain rules)
npm run test:api         # API tests (test/api): real app + MySQL database "<DATABASE_URL name>_test",
                         # created, migrated, emptied and filled with test/api/fixtures.ts on each run
npx tsc -p tsconfig.test.json  # types of app + tests (CI runs all of this: .github/workflows/ci.yml)
npm run db:migrate:dev   # new migration from schema.prisma changes
npm run db:seed          # admin, couriers, Lao address lists (safe to re-run)
npm run db:seed:demo     # demo shop data (password demo1234)

# frontend/
npm run dev              # Nuxt dev server
npm run lint && npm run typecheck
```
