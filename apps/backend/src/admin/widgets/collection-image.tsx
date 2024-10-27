import React, { useState } from "react";
import type { WidgetConfig, ProductCollectionDetailsWidgetProps } from "@medusajs/admin";
import { useMedusa } from "medusa-react";

const CollectionImageUploadWidget = ({ productCollection, notify }: ProductCollectionDetailsWidgetProps) => {
    const [selectedFile, setSelectedFile] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const { client } = useMedusa();

    const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        setSelectedFile(file || null);
    };

    const handleUpload = async () => {
        if (!selectedFile) {
            notify.error("Error", "Please select a file to upload.");
            return;
        }

        setIsLoading(true);

        try {
            const uploadResponse = await client.admin.uploads.create([selectedFile]);
            const uploadedImageUrl = uploadResponse.uploads[0].url;

            await client.admin.collections.update(productCollection.id, {
                metadata: {
                    ...productCollection.metadata,
                    image_url: uploadedImageUrl,
                },
            });

            notify.success("Success", "Image uploaded and added to collection metadata!");
        } catch (error) {
            notify.error("Error", "Failed to upload the image.");
            console.error(error);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <div className="bg-white p-8 border border-gray-200 rounded-lg">
            <h1 className="text-grey-90 inter-xlarge-semibold">Upload Image for {productCollection.title} collection</h1>
            <input type="file" accept="image/*" onChange={handleFileChange} className="my-4" />
            <button className="bg-black text-white rounded p-2" onClick={handleUpload} disabled={isLoading}>
                {isLoading ? "Uploading..." : "Upload Image"}
            </button>
        </div>
    );
};

export const config: WidgetConfig = {
    zone: "product_collection.details.after",
};

export default CollectionImageUploadWidget;
