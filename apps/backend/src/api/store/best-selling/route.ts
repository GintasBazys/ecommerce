import { MedusaRequest, MedusaResponse } from "@medusajs/medusa";
import Medusa from "@medusajs/medusa-js";

const medusa = new Medusa({
    baseUrl: process.env.MEDUSA_BACKEND_URL,
    maxRetries: 3,
    apiKey: process.env.MEDUSA_API_TOKEN,
});

export async function GET(req: MedusaRequest, res: MedusaResponse): Promise<void> {
    try {
        const { orders } = await medusa.admin.orders.list({
            limit: 8,
            offset: 0,
            fulfillment_status: ["fulfilled"],
        });

        const productSalesMap: { [productId: string]: number } = {};

        orders.forEach((order) => {
            order.items.forEach((item) => {
                const productId = item.variant.product_id;
                if (productId) {
                    if (productSalesMap[productId]) {
                        productSalesMap[productId] += item.quantity;
                    } else {
                        productSalesMap[productId] = item.quantity;
                    }
                }
            });
        });

        const bestSellingProductIds = Object.entries(productSalesMap)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 8)
            .map(([productId]) => productId);

        let products;

        if (bestSellingProductIds.length > 0) {
            products = await Promise.all(
                bestSellingProductIds.map(async (id) => {
                    const { product } = await medusa.admin.products.retrieve(id);
                    return product;
                })
            );
        } else {
            const { products: latestProducts } = await medusa.admin.products.list({
                limit: 8,
            });

            products = latestProducts;
        }
        res.status(200).json({ products });
    } catch (error) {
        console.error("Error fetching products:", error);
        res.status(500).json({ error: "Failed to fetch products" });
    }
}
