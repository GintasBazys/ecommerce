import { createClient } from "@supabase/supabase-js";
import { AbstractSearchService } from "@medusajs/utils";

class MySearchService extends AbstractSearchService {
    isDefault = false;
    private client_: any;

    constructor(config) {
        //@ts-expect-error
        super(config);
        this.client_ = createClient(process.env.SUPABASE_URL, process.env.SUPABASE_KEY);
    }

    async search(indexName: string, query: string, options: Record<string, any>) {
        const searchQuery = query.trim();
        if (!searchQuery) {
            return { hits: [], count: 0, facets: [] };
        }

        try {
            const { data: productData, error: productError } = await this.client_
                .from("product")
                .select(
                    `
                    id,
                    title,
                    description,
                    handle,
                    thumbnail,
                    status,
                    created_at,
                    updated_at
                `
                )
                .ilike("title", `%${searchQuery}%`)
                .limit(50);

            if (productError) {
                throw new Error(`Product search failed: ${productError.message}`);
            }

            if (!productData || productData.length === 0) {
                return { hits: [], count: 0, facets: [] };
            }

            const { data: variantData, error: variantError } = await this.client_
                .from("product_variant")
                .select(
                    `
                    id,
                    title,
                    product_id,
                    sku,
                    barcode,
                    inventory_quantity
                `
                )
                .in(
                    "product_id",
                    productData.map((p) => p.id)
                );

            if (variantError) {
                throw new Error(`Variant fetch failed: ${variantError.message}`);
            }

            const { data: variantMoneyAmountData, error: variantMoneyAmountError } = await this.client_
                .from("product_variant_money_amount")
                .select(
                    `
                    variant_id,
                    money_amount_id
                `
                )
                .in(
                    "variant_id",
                    variantData.map((v) => v.id)
                );

            if (variantMoneyAmountError) {
                throw new Error(`Variant money amount fetch failed: ${variantMoneyAmountError.message}`);
            }

            const { data: moneyAmountData, error: moneyAmountError } = await this.client_
                .from("money_amount")
                .select(
                    `
                    id,
                    currency_code,
                    amount
                `
                )
                .in(
                    "id",
                    variantMoneyAmountData.map((vma) => vma.money_amount_id)
                );

            if (moneyAmountError) {
                throw new Error(`Money amount fetch failed: ${moneyAmountError.message}`);
            }

            const moneyAmountMap = new Map(moneyAmountData.map((ma) => [ma.id, ma]));

            const moneyAmountsByVariant = variantMoneyAmountData.reduce((acc, vma) => {
                if (!acc[vma.variant_id]) {
                    acc[vma.variant_id] = [];
                }
                const moneyAmount = moneyAmountMap.get(vma.money_amount_id);
                if (moneyAmount) {
                    acc[vma.variant_id].push(moneyAmount);
                }
                return acc;
            }, {});

            const variantsByProduct = variantData.reduce((acc, variant) => {
                if (!acc[variant.product_id]) {
                    acc[variant.product_id] = [];
                }
                acc[variant.product_id].push({
                    ...variant,
                    prices: moneyAmountsByVariant[variant.id] || [],
                });
                return acc;
            }, {});

            const enrichedProducts = productData.map((product) => ({
                ...product,
                variants: variantsByProduct[product.id] || [],
            }));

            return {
                hits: enrichedProducts,
                count: enrichedProducts.length,
                facets: [],
            };
        } catch (error) {
            throw new Error(`Search operation failed: ${error.message}`);
        }
    }

    createIndex(indexName: string, options: Record<string, any>) {
        throw new Error("Method not implemented.");
    }

    getIndex(indexName: string) {
        throw new Error("Method not implemented.");
    }

    addDocuments(indexName: string, documents: Record<string, any>[], type: string) {
        throw new Error("Method not implemented.");
    }

    replaceDocuments(indexName: string, documents: Record<string, any>[], type: string) {
        throw new Error("Method not implemented.");
    }

    deleteDocument(indexName: string, document_id: string | number) {
        throw new Error("Method not implemented.");
    }

    deleteAllDocuments(indexName: string) {
        throw new Error("Method not implemented.");
    }

    updateSettings(indexName: string, settings: Record<string, any>) {
        throw new Error("Method not implemented.");
    }
}

export default MySearchService;
