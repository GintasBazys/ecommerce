import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { ProductDTO } from "@medusajs/framework/types"
import { Container, Heading, Badge } from "@medusajs/ui"
import { Spinner } from "@medusajs/icons"
import { useEffect, useState } from "react"

type Props = { data: ProductDTO }

const StarRating = ({ rating }: { rating: number }) => {
  const fullStars = Math.floor(rating)
  const halfStar = rating - fullStars >= 0.5
  const emptyStars = 5 - fullStars - (halfStar ? 1 : 0)

  return (
    <div className="flex items-center space-x-1">
      {Array.from({ length: fullStars }).map((_, i) => (
        <span key={`full-${i}`} className="text-yellow-500">&#9733;</span>
      ))}
      {halfStar && <span>&#189;</span>}
      {Array.from({ length: emptyStars }).map((_, i) => (
        <span key={`empty-${i}`} className="text-gray-300">&#9733;</span>
      ))}
    </div>
  )
}

const ProductRatingWidget = ({ data }: Props) => {
  const productId = data.id

  const rawMeta = data.metadata?.averageRating

const initialAverage: number | null =
  typeof rawMeta === "string"
    ? parseFloat(rawMeta)
    : null

const [average, setAverage] = useState<number | null>(initialAverage)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const updateProductMetadata = async (id: string, avg: number) => {
      const newMeta = { averageRating: String(avg) }

    const res = await fetch(`/admin/products/${id}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      credentials: "include",
      body: JSON.stringify({ metadata: newMeta }),
    })

    if (!res.ok) {
      throw new Error("Failed to update product metadata")
    }
    return await res.json()
  }

  useEffect(() => {
    let isMounted = true

    const syncRating = async () => {
        try {
            if (!isMounted) return

            const reviewsData = await fetch(`/store/products/${productId}/reviews`, {
                method: "GET",
                headers: {
                    "Content-Type": "application/json",
                    "x-publishable-api-key": `${import.meta.env.VITE_PUBLISHABLE_API_KEY}`,
                  },
            })
            if (!reviewsData.ok) {
                throw new Error("Failed to load product reviews")
              }
            const reviews = await reviewsData.json()

            if (average !== reviews.average_rating) {
            await updateProductMetadata(productId, reviews.average_rating)
            }
            setAverage(reviews.average_rating)
      } catch (err) {
        console.error(err)
        if (isMounted) setError("Could not load rating")
      } finally {
        if (isMounted) setLoading(false)
      }
    }

    syncRating()
    return () => {
      isMounted = false
    }
  }, [productId])

  return (
    <Container className="p-4 border-b">
      <Heading level="h3">Customer Rating</Heading>
          {loading && (
            <Container className="p-4 border-b flex items-center justify-center">
                <Spinner className="animate-spin w-6 h-6" />
            </Container>
      )}

      {!loading && error && (
        <div className="text-red-500 mt-2 text-sm">{error}</div>
      )}
      {!loading && average !== null && !isNaN(average) && (
              <div className="flex items-center space-x-2 mt-2">
          <StarRating rating={average ?? 0} />
          <Badge color="grey">{average.toFixed(1)} / 5</Badge>
        </div>
      )}

      {!loading && average === null && (
        <div className="text-sm text-gray-500 mt-2">No ratings yet</div>
      )}
    </Container>
  )
}

export const config = defineWidgetConfig({
  zone: "product.details.after",
})

export default ProductRatingWidget
