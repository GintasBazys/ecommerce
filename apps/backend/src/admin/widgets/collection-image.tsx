import { defineWidgetConfig } from "@medusajs/admin-sdk";
import { ProductCategoryDTO } from "@medusajs/framework/types";
import { Container, Heading, Button, Input } from "@medusajs/ui";
import { ChangeEvent, useState } from "react";

const CollectionImageUploadWidget = ({ data }: { data: ProductCategoryDTO }) => {
    const [collectionData, setCollectionData] = useState({
        ...data,
        metadata: data.metadata || {},
    });
    const [image, setImage] = useState<File | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<null | string>(null);

    const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            setImage(file);
            setError(null);
        }
    };

    const deletePreviousImage = async (previousImageUrl: string) => {
        try {
            await fetch("/admin/digital-products/delete", {
                method: "DELETE",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ files: [previousImageUrl] }),
                credentials: "include",
            });
        } catch (error) {
            console.error("Error deleting previous image:", error);
        }
    };

    const handleUpload = async () => {
        if (!image) {
            setError("Please select a file first");
            return;
        }

        setIsLoading(true);
        setError(null);

        try {
            if (collectionData.metadata?.collectionImage) {
                //@ts-ignore
                await deletePreviousImage(collectionData.metadata.collectionImage);
            }

            const formData = new FormData();
            formData.append("files", image);
            const type = "main";

            const { files } = await fetch(`/admin/digital-products/upload/${type}`, {
                method: "POST",
                credentials: "include",
                body: formData,
            }).then((res) => res.json());

            const imageUrl = files[0]?.url;

            if (imageUrl) {
                const updatedMetadata = {
                    ...collectionData.metadata,
                    collectionImage: imageUrl,
                };

                await updateCollectionMetadata(collectionData.id, updatedMetadata);
                setCollectionData((prevData) => ({
                    ...prevData,
                    metadata: updatedMetadata,
                }));

                window.location.reload();
            } else {
                throw new Error("No image URL returned from upload response");
            }
        } catch (err) {
            const errorMessage = err instanceof Error ? err.message : "Unknown error occurred";
            setError(errorMessage);
            console.error("Upload error:", err);
        } finally {
            setIsLoading(false);
        }
    };

    return (
        <Container className="divide-y p-0">
            <div className="flex items-center justify-between px-6 py-4">
                <Heading level="h2">Collection Banner Image Upload</Heading>
            </div>
            <div className="px-6 py-4 space-y-4">
                <div>
                    <Input type="file" onChange={handleFileChange} accept="image/*" disabled={isLoading} />
                    {image && (
                        <div className="mt-2 text-sm text-gray-600">
                            Selected: {image.name} ({(image.size / 1024).toFixed(2)} KB)
                        </div>
                    )}
                </div>

                {error && <div className="text-red-500 text-sm">{error}</div>}

                <Button onClick={handleUpload} disabled={isLoading || !image} variant="primary" className="w-full">
                    {isLoading ? "Uploading..." : "Upload Image"}
                </Button>
                {typeof collectionData.metadata?.collectionImage && (
                    <>
                        <img src={String(collectionData.metadata.collectionImage)} alt="Collection Banner" className="mt-4 w-full h-auto" />
                    </>
                )}
            </div>
        </Container>
    );
};

export const config = defineWidgetConfig({
    zone: "product_category.details.after",
});

export default CollectionImageUploadWidget;

const updateCollectionMetadata = async (collectionId: string, metadata: Record<string, string>) => {
    try {
        const response = await fetch(`/admin/product-categories/${collectionId}`, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            credentials: "include",
            body: JSON.stringify({ metadata }),
        });

        if (!response.ok) {
            throw new Error("Failed to update collection metadata on /admin/product-categories");
        }

        return await response.json();
    } catch (error) {
        console.error("Error updating metadata:", error);
        throw error;
    }
};
