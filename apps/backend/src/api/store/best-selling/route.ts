import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http";
import { IOrderModuleService, IProductModuleService } from "@medusajs/framework/types";
import { Modules } from "@medusajs/framework/utils";

const PUBLISHABLE_API_KEY = process.env.PUBLISHABLE_API_KEY;

export const GET = async (req: MedusaRequest, res: MedusaResponse) => {
    if (!PUBLISHABLE_API_KEY) {
        return res.status(500).json({ error: "Publishable API key is missing" });
    }

    req.headers["x-publishable-api-key"] = PUBLISHABLE_API_KEY;

    const productModuleService: IProductModuleService = req.scope.resolve(Modules.PRODUCT);
    const orderModuleService: IOrderModuleService = req.scope.resolve(Modules.ORDER);

    try {
        const orders = await orderModuleService.listOrders({});

        const productSalesCount = {};

        orders.forEach((order) => {
            order.items.forEach((item) => {
                const productId = item.product_id;
                if (productId) {
                    productSalesCount[productId] = (productSalesCount[productId] || 0) + item.quantity;
                }
            });
        });

        const bestsellingProductIds = Object.keys(productSalesCount).sort((a, b) => productSalesCount[b] - productSalesCount[a]);

        const topProducts = await productModuleService.listProducts({
            id: bestsellingProductIds.slice(0, 10),
        });

        const response = topProducts.map((product) => ({
            id: product.id,
            title: product.title,
            salesCount: productSalesCount[product.id] || 0,
        }));

        res.json({
            bestsellers: response,
        });
    } catch (error) {
        res.status(500).json({ error: "An error occurred while fetching bestsellers" });
    }
};
