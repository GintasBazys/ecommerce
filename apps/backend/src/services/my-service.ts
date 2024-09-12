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
        const searchQuery = query;
        if (!searchQuery.trim()) {
            return {
                hits: [],
                count: 0,
                facets: [],
            };
        }

        const { data: productData, error: productError } = await this.client_
            .from("product")
            .select(
                `
                *,
                product_variant(*)
            `
            )
            .ilike("title", `%${searchQuery}%`)
            .limit(50);

        if (productError) {
            throw new Error(`Search failed: ${productError.message}`);
        }

        const variantIds = productData.flatMap((product) => product.product_variant.map((variant) => variant.id));

        const { data: variantMoneyAmountData, error: variantMoneyAmountError } = await this.client_
            .from("product_variant_money_amount")
            .select("*")
            .in("variant_id", variantIds);

        if (variantMoneyAmountError) {
            throw new Error(`Fetching variant money amounts failed: ${variantMoneyAmountError.message}`);
        }

        const moneyAmountIds = variantMoneyAmountData.flatMap((vma) => vma.money_amount_id);

        const { data: moneyAmountData, error: moneyAmountError } = await this.client_
            .from("money_amount")
            .select("*")
            .in("id", moneyAmountIds);

        if (moneyAmountError) {
            throw new Error(`Fetching money amounts failed: ${moneyAmountError.message}`);
        }

        const moneyAmountMap = new Map(moneyAmountData.map((ma) => [ma.id, ma]));

        productData.forEach((product) => {
            product.product_variant.forEach((variant) => {
                const relatedMoneyAmounts = variantMoneyAmountData
                    .filter((vma) => vma.variant_id === variant.id)
                    .map((vma) => moneyAmountMap.get(vma.money_amount_id));

                variant.money_amount = relatedMoneyAmounts;
            });
        });

        return {
            hits: productData,
            count: productData.length,
            facets: [],
        };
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
