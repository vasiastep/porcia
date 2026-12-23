# Порція: agent instructions

A personal food diary web app for one owner, used mainly on an iPhone. Stack: Next.js App Router, strict TypeScript, shadcn/ui, Tailwind CSS, MongoDB through Mongoose.

**Current state:** version 1 is built in the stage order of [docs/08-delivery.md](docs/08-delivery.md). Unticked boxes there and in the other documents are not done or not verified yet.

## Read before you work

Always read [GLOSSARY.md](GLOSSARY.md) and [docs/01-domain.md](docs/01-domain.md) first. Then read what the task touches:

| Task | Document |
|---|---|
| Calories, macros, daily goal, statistics, number input and rounding | [docs/02-nutrition.md](docs/02-nutrition.md) |
| Pages, routes, forms, mobile behaviour | [docs/03-mobile-flows.md](docs/03-mobile-flows.md) |
| Module layout, queries, Server Actions, error codes | [docs/04-nextjs.md](docs/04-nextjs.md) |
| Models, indexes, versioned writes, transactions | [docs/05-mongodb.md](docs/05-mongodb.md) |
| Login, sessions, owner creation | [docs/06-access.md](docs/06-access.md) |
| Manifest, icons, safe areas, iPhone checks | [docs/07-iphone.md](docs/07-iphone.md) |
| Stages, test cases U/I/E, definition of done | [docs/08-delivery.md](docs/08-delivery.md) |
| Hosting on Vercel and Atlas, local and test databases, backups | [docs/09-deployment.md](docs/09-deployment.md) |

The documents are the source of truth. If a task conflicts with them, or they do not answer a question about behaviour, ask the owner. When a decision changes, update the document in the same change. Record decisions that are hard to reverse in `docs/adr/`.

## Language

- UI text, error messages and `docs/`: Ukrainian. Code, identifiers and commit messages: English.
- Use the glossary terms and their code names: Продукт `Product`, Рецепт `Recipe`, Позиція рецепта `RecipeItem`, Приготована страва `Dish`, Інгредієнт `Ingredient`, Прийом їжі `Meal`, Тип прийому їжі `mealType`, Порція `Portion`, Разова порція `oneOff`, Поживність `Nutrition`, Готова вага `cookedWeightG`, Страва, що готується `cooking`, Доступна страва `available`, Ціль на день `Goal`, Чернетка `draft`. `kind` means only the portion type, `product`, `dish` or `oneOff` (search accepts `product`, `dish` and `all`).
- The database is `porciia` and the cookies are `__Host-porciia` and `porciia-dev`, with a double `i`. Only the repository is named `porcia`.

## Rules that are easy to break

**Domain**
- Only a saved `Meal` changes the day's totals. Creating or finishing a `Dish` never records consumption.
- History is a snapshot. Dishes and meals keep their own `per100` values. Editing a product or recipe never recalculates saved records. Editing a dish updates its recorded portions only when the owner explicitly chooses it, see [docs/adr/0002-dish-corrections.md](docs/adr/0002-dish-corrections.md). Changing the grams of an existing line uses the values stored in that line. Only the explicit "Оновити показники" action on a line takes the current values of its source. Detect a changed source by comparing `per100`, never `version`.
- A portion has one source, a product or a dish, or it is `oneOff`. A one-off portion stores a name and `total` for the whole portion, entered by the owner, with no grams or `per100`. It never appears in products or search.
- Per-100 g values of a dish divide by `cookedWeightG`, never by the sum of ingredient weights.
- A dish saved without `cookedWeightG` is `cooking` and cannot be a portion source. Entering the weight makes it `available`, and it never goes back to `cooking`.
- Availability is set by the owner (`available` or `finished`). A `finished` dish cannot be added as a new portion. Do not track remaining grams.
- Only unused records can be deleted: a product that is in no recipe, dish or meal, a dish without recorded portions, and any recipe. Dishes do not reference recipes.
- There is one daily goal for all days, past ones too. A new goal replaces the old one and no history of goals is kept, see [docs/adr/0003-one-daily-goal.md](docs/adr/0003-one-daily-goal.md). The goal is only compared with the totals: it never changes records or statistics and never blocks a save.
- Names are not unique. Identify dishes by id and show the preparation date.

**Calculations and dates**
- All nutrition formulas live in the pure module `src/domain/nutrition.ts`. The client uses it for preview and the server recalculates before saving. Never accept derived totals from the client. The `total` of a one-off portion is owner input, not a derived value.
- Store unrounded numbers. Round once, for display, after summing.
- `preparedOn` and `eatenOn` are local calendar dates (`YYYY-MM-DD`). Never build them with `toISOString()` and never derive `eatenOn` from `createdAt`. Neither date may be later than today on the device.
- The average in statistics excludes today. Sums and the chart include it.

**Data and access**
- Use Mongoose only, in the Node.js runtime. No separate `MongoClient`, no Edge Runtime.
- Edit with a conditional write on `{_id, version}` plus `$inc: {version: 1}`. No unconditional `save()`, no blind `upsert`, no `__v`.
- "Остання порція" writes the meal and the dishes in one transaction, and "Оновити записані порції" writes the dish and its meals in one. Both need a replica set. Pass the same session to every query and run them one after another. Never fall back to separate writes.
- Vercel runs several instances. Keep nothing shared in process memory: failed logins live in `loginAttempts`.
- Every private read function and Server Action checks the session itself, next to the data access. A check in a layout is not enough.

**Out of scope for version 1:** registration, roles, `userId` fields, OAuth, password reset by email, offline mode, service worker, push notifications, a separate API server, client-side global state, hiding or archiving products and recipes, using a dish as an ingredient, a dark theme, keeping unsaved drafts in browser storage.

## Commands

`package.json` lists the scripts. `npm run test:e2e` builds the application itself and starts it on port 3100. `db:*` and `owner:*` scripts use variables that are already set, otherwise `.env.local`.

## Checks

- Before you report code as done, run `lint`, `typecheck` and the tests for what you changed. Say what you did not run.
- Name tests after the case IDs in [docs/08-delivery.md](docs/08-delivery.md) (`U01`, `I07`, `E03`) when they cover one.
- Integration and end-to-end tests use their own temporary database named `porciia_test_*`. They must never clear any other one.
- The working database is in Atlas and only the owner runs scripts against it. Never pass `--atlas` yourself. Local development and tests use the MongoDB server on port 27017 (replica set `rs0`). It also holds databases of the owner's other projects: touch only `porciia` and `porciia_test_*`.
- Tick a checkbox in `docs/` only when the feature is implemented and verified. Items for a physical iPhone are ticked by the owner.

## Secrets

- Do not open or print `.env`, `.env.local` or `.env.*.local`. Document variable names in `.env.example`, without values.
- Never put the owner's password, hashes, session tokens, cookies or the database URI in code, seed data, logs or chat.
