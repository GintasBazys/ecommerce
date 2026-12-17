import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { sdk } from "../../lib/sdk"

export type LocalizedHandleEntityType = "product" | "product_category" | "blog_post" | "blog_category"

type LocalizedHandlesResponse = {
  locales: string[]
  handles: Record<string, string>
}

type Props = {
  entityType: LocalizedHandleEntityType
  entityId: string
  // The record's own (English) handle, shown as the placeholder of every empty field.
  ownHandle?: string | null
}

const HANDLE_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*$/

function errorMessage(error: unknown): string {
  return error instanceof Error && error.message ? error.message : "Failed to save handles"
}

// The record's URL handle in each of the store's other languages (Settings > Store > Locales). An empty
// field keeps the record's own handle in that language. Saved through POST /admin/localized-handles.
export const LocalizedHandlesSection = ({ entityType, entityId, ownHandle }: Props) => {
  const queryClient = useQueryClient()
  const queryKey = ["localized-handles", entityType, entityId]
  const [draft, setDraft] = useState<Record<string, string>>({})

  const { data, isLoading } = useQuery({
    queryKey,
    queryFn: () =>
      sdk.client.fetch<LocalizedHandlesResponse>("/admin/localized-handles", {
        query: { entity_type: entityType, entity_id: entityId },
      }),
  })

  useEffect(() => {
    if (data) {
      setDraft(Object.fromEntries(data.locales.map((locale) => [locale, data.handles[locale] ?? ""])))
    }
  }, [data])

  const save = useMutation({
    mutationFn: (handles: Record<string, string>) =>
      sdk.client.fetch<LocalizedHandlesResponse>("/admin/localized-handles", {
        method: "POST",
        body: { entity_type: entityType, entity_id: entityId, handles },
      }),
    onSuccess: (response) => {
      queryClient.setQueryData(queryKey, response)
      toast.success("Handles saved")
    },
    onError: (error) => toast.error(errorMessage(error)),
  })

  const locales = data?.locales ?? []
  const invalid = Object.values(draft).some((handle) => handle.trim() && !HANDLE_PATTERN.test(handle.trim()))
  const changed = locales.some((locale) => (draft[locale] ?? "").trim() !== (data?.handles[locale] ?? ""))

  return (
    <Container className="divide-y p-0">
      <div className="px-6 py-4">
        <Heading level="h2">Localized handles</Heading>
        <Text size="small" className="text-ui-fg-subtle">
          The URL handle in other languages. Leave a field empty to use the default handle.
        </Text>
      </div>
      <div className="flex flex-col gap-y-4 px-6 py-4">
        {isLoading && <Text size="small">Loading...</Text>}
        {!isLoading && !locales.length && (
          <Text size="small" className="text-ui-fg-subtle">
            Add another language to the store (Settings &gt; Store) to set handles for it.
          </Text>
        )}
        {locales.map((locale) => {
          const value = draft[locale] ?? ""
          const fieldInvalid = Boolean(value.trim()) && !HANDLE_PATTERN.test(value.trim())

          return (
            <div key={locale} className="flex flex-col gap-y-1">
              <Label htmlFor={`localized-handle-${locale}`} size="small" weight="plus">
                {locale}
              </Label>
              <Input
                id={`localized-handle-${locale}`}
                value={value}
                placeholder={ownHandle ?? undefined}
                aria-invalid={fieldInvalid}
                onChange={(event) => setDraft((current) => ({ ...current, [locale]: event.target.value }))}
              />
              {fieldInvalid && (
                <Text size="small" className="text-ui-fg-error">
                  Use lowercase letters, digits and single hyphens.
                </Text>
              )}
            </div>
          )
        })}
        {locales.length > 0 && (
          <div className="flex justify-end">
            <Button
              size="small"
              variant="secondary"
              disabled={!changed || invalid}
              isLoading={save.isPending}
              onClick={() =>
                save.mutate(Object.fromEntries(locales.map((locale) => [locale, (draft[locale] ?? "").trim()])))
              }
            >
              Save
            </Button>
          </div>
        )}
      </div>
    </Container>
  )
}
