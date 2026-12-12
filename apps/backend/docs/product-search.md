# Product search

The storefront's search page, header suggestions and category listings (category pages and all products) run on Medusa's Search Module (registered by default with the PostgreSQL provider: full-text search with `pg_trgm` typo tolerance). The `product` index is declared in `src/search/product.ts`, with its document mapping in `src/lib/product-search.ts`. It holds searchable text (title, subtitle, description, handle, variant titles, SKUs), filter and facet fields (categories, collection, type, tags, `in_stock`), `created_at` and a lowercased `title_sort` for sorting, `scope_category_ids` (a filter-only copy of the categories that scopes a category page, which disjunctive faceting leaves in place while it relaxes the subcategory facet), and one `price_<currency>` field per currency in `SEARCH_PRICE_CURRENCIES`. That field holds the lowest calculated price, including sale price lists, in the first region using that currency. Search hits return only `id` and `handle`; the storefront loads the products themselves through `/store/products`, so cards always show live prices and stock.

`POST /store/search` exposes only this index (`configureStoreSearch` in `src/api/middlewares.ts`). Because the index has filterable `status` and `sales_channel_ids` fields, Medusa narrows every store query to published products in the publishable key's sales channels.

## Deploying and rebuilding

`medusa db:migrate` (run by `deploy/hetzner/deploy.sh`) also runs `db:migrate:search`. That creates the index, or creates a new version of it when the definition changed. A worker process (`WORKER_MODE=shared` or `worker`) fills it on startup and logs `[Search] Seeded "product"`; until then the storefront's search returns errors. To rebuild by hand, use **Settings → Search** in the admin, or run `medusa db:migrate:search` and restart a worker.

## Staying current

Product, variant and inventory events update the affected products straight away. Some changes emit none of these events: price lists starting or ending, and reservations from orders. For those, the `reindex-product-search` job refreshes the index in place every hour. It skips its run until the first seed has made the index ready.

## Adding a currency

Add the currency code to `SEARCH_PRICE_CURRENCIES` (backend) and `INDEXED_PRICE_CURRENCIES` (`apps/storefront/server/utils/product-search.ts`), deploy, and run the migration. The changed definition builds and seeds a new index version, then swaps it in. Until a currency is indexed, price sort and the price filter are ignored for regions that use it.

Prices in the index are before tax. The storefront converts the shopper's tax-inclusive price filter, and the price range it shows, using the tax ratio it reads from the products it loads. Sorting needs no conversion, since one VAT rate scales every price equally.
