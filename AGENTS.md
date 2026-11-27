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
   `prisma/migrations`. Never `db push` against a real database.

## 5. Business decisions (agreed defaults)

* Stock is reserved when an order is created and returned when it is cancelled or deleted.
* Cost is the weighted average of shelf stock and each approved receiving bill; each order line keeps the cost it sold at.
* Shipping = base fee + extra per piece × (pieces − 1), per courier, editable by admin.
* Profit per bill excludes shipping. Freebie / claim lines are not charged.
* Slips: duplicates are always refused (image hash). Lao banks have no public slip-checking service, so staff
  accept or reject each slip; a future provider plugs in through `ISlipVerifier`.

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
