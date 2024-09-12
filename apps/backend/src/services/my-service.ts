import { createClient } from "@supabase/supabase-js";
import { AbstractSearchService } from "@medusajs/utils";

class MySearchService extends AbstractSearchService {
    isDefault = false;
    private client_: any;

    constructor(config) {
        //@ts-expect-error
        super(config);
        // Initialize Supabase client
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
        const { data, error } = await this.client_
            .from("product")
            .select(
                `
      *,
      product_variant(*)
    `
            )
            .ilike("title", `%${searchQuery}%`)
            .limit(50);

        if (error) {
            throw new Error(`Search failed: ${error.message}`);
        }

        return {
            hits: data,
            count: data.length,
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
