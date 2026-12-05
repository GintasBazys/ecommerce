import { defineRouteConfig } from "@medusajs/admin-sdk";
import { ChatBubbleLeftRight } from "@medusajs/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { useMemo, useState } from "react";
import {
  Button,
  Container,
  DataTable,
  DataTablePaginationState,
  FocusModal,
  Heading,
  Input,
  Label,
  Select,
  Text,
  Textarea,
  Toaster,
  createDataTableColumnHelper,
  toast,
  useDataTable,
} from "@medusajs/ui";
import { sdk } from "../../lib/sdk";

type BlogPost = {
  id: string;
  title: string;
  slug: string;
  status: "draft" | "published" | "archived";
  category_id?: string | null;
  published_at?: string | null;
  locale?: string | null;
  created_at: string;
};

type BlogCategory = {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  locale?: string | null;
  sort_order?: number;
};

// Storefront locales; "all" stores null so the category is shown in every locale.
const LOCALE_OPTIONS = [
  { value: "all", label: "All locales" },
  { value: "en", label: "English" },
  { value: "lt", label: "Lithuanian" },
];

const BlogPage = () => {
  const queryClient = useQueryClient();
  const [openCategoryModal, setOpenCategoryModal] = useState(false);
  const [categoryName, setCategoryName] = useState("");
  const [categorySlug, setCategorySlug] = useState("");
  const [categoryDescription, setCategoryDescription] = useState("");
  const [categoryLocale, setCategoryLocale] = useState("all");
  const [categorySortOrder, setCategorySortOrder] = useState("0");
  const [pagination, setPagination] = useState<DataTablePaginationState>({
    pageIndex: 0,
    pageSize: 15,
  });

  const offset = useMemo(() => pagination.pageIndex * pagination.pageSize, [pagination]);

  const { data: postsData, isLoading } = useQuery<{
    posts: BlogPost[];
    count: number;
    limit: number;
    offset: number;
  }>({
    queryKey: ["blog-posts", pagination.pageIndex, pagination.pageSize],
    queryFn: () =>
      sdk.client.fetch("/admin/blog/posts", {
        query: {
          limit: pagination.pageSize,
          offset,
        },
      }),
  });

  const { data: categoriesData } = useQuery<{ categories: BlogCategory[] }>({
    queryKey: ["blog-categories"],
    queryFn: () =>
      sdk.client.fetch("/admin/blog/categories", {
        query: {
          limit: 100,
          offset: 0,
        },
      }),
  });

  const createCategoryMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/blog/categories", {
        method: "POST",
        body: {
          name: categoryName,
          slug: categorySlug,
          description: categoryDescription || undefined,
          locale: categoryLocale === "all" ? null : categoryLocale,
          sort_order: Number(categorySortOrder) || 0,
        },
      }),
    onSuccess: () => {
      toast.success("Category created");
      queryClient.invalidateQueries({ queryKey: ["blog-categories"] });
      setCategoryName("");
      setCategorySlug("");
      setCategoryDescription("");
      setCategoryLocale("all");
      setCategorySortOrder("0");
      setOpenCategoryModal(false);
    },
    onError: () => {
      toast.error("Failed to create category");
    },
  });

  const deletePostMutation = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/blog/posts/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Post deleted");
      queryClient.invalidateQueries({ queryKey: ["blog-posts"] });
    },
    onError: () => {
      toast.error("Failed to delete post");
    },
  });

  const deleteCategoryMutation = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/blog/categories/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Category deleted");
      queryClient.invalidateQueries({ queryKey: ["blog-categories"] });
    },
    onError: () => {
      toast.error("Failed to delete category");
    },
  });

  const categoryById = useMemo(() => {
    const map: Record<string, BlogCategory> = {};
    (categoriesData?.categories || []).forEach((category) => {
      map[category.id] = category;
    });
    return map;
  }, [categoriesData]);

  const columnHelper = createDataTableColumnHelper<BlogPost>();

  const columns = [
    columnHelper.accessor("title", {
      header: "Title",
    }),
    columnHelper.accessor("slug", {
      header: "Slug",
    }),
    columnHelper.accessor("status", {
      header: "Status",
    }),
    columnHelper.accessor("locale", {
      header: "Locale",
      cell: ({ row }) => <Text size="small">{row.original.locale ? row.original.locale.toUpperCase() : "All"}</Text>,
    }),
    columnHelper.accessor("category_id", {
      header: "Category",
      cell: ({ row }) => {
        const categoryId = row.original.category_id;

        if (!categoryId) {
          return <Text size="small">-</Text>;
        }

        return <Text size="small">{categoryById[categoryId]?.name || "Unknown"}</Text>;
      },
    }),
    columnHelper.accessor("published_at", {
      header: "Published",
      cell: ({ row }) => {
        if (!row.original.published_at) {
          return <Text size="small">-</Text>;
        }

        return <Text size="small">{new Date(row.original.published_at).toLocaleDateString()}</Text>;
      },
    }),
    columnHelper.display({
      id: "actions",
      header: "Actions",
      cell: ({ row }) => {
        return (
          <div className="flex items-center gap-2">
            <Button size="small" variant="secondary" asChild>
              <Link to={`/blog/posts/${row.original.id}`}>Edit</Link>
            </Button>
            <Button
              size="small"
              variant="danger"
              onClick={() => deletePostMutation.mutate(row.original.id)}
              isLoading={deletePostMutation.isPending}
            >
              Delete
            </Button>
          </div>
        );
      },
    }),
  ];

  const table = useDataTable({
    columns,
    data: postsData?.posts || [],
    rowCount: postsData?.count || 0,
    getRowId: (row) => row.id,
    isLoading,
    pagination: {
      state: pagination,
      onPaginationChange: setPagination,
    },
  });

  return (
    <div className="flex flex-col gap-4">
      <Container>
        <div className="flex items-center justify-between px-6 py-4">
          <Heading level="h2">Blog posts</Heading>
          <Button size="small" asChild>
            <Link to="/blog/posts/new">Create post</Link>
          </Button>
        </div>

        <DataTable instance={table}>
          <DataTable.Table />
          <DataTable.Pagination />
        </DataTable>
      </Container>

      <Container>
        <div className="flex items-center justify-between px-6 py-4">
          <Heading level="h2">Categories</Heading>
          <Button size="small" onClick={() => setOpenCategoryModal(true)}>
            Create category
          </Button>
        </div>

        <div className="flex flex-col gap-2 px-6 pb-6">
          {(categoriesData?.categories || []).map((category) => {
            return (
              <div key={category.id} className="bg-ui-bg-base border-ui-border-base flex items-center justify-between rounded-md border p-3">
                <div className="flex flex-col">
                  <Text size="small" weight="plus">
                    {category.name}
                  </Text>
                  <Text size="small" className="text-ui-fg-subtle">
                    {category.slug} · {category.locale ? category.locale.toUpperCase() : "All locales"} · order {category.sort_order ?? 0}
                  </Text>
                </div>
                <Button
                  size="small"
                  variant="danger"
                  onClick={() => deleteCategoryMutation.mutate(category.id)}
                  isLoading={deleteCategoryMutation.isPending}
                >
                  Delete
                </Button>
              </div>
            );
          })}
          {!categoriesData?.categories?.length ? (
            <Text size="small" className="text-ui-fg-subtle">
              No categories yet.
            </Text>
          ) : null}
        </div>
      </Container>

      <FocusModal open={openCategoryModal} onOpenChange={setOpenCategoryModal}>
        <FocusModal.Content>
          <FocusModal.Header>
            <div className="flex items-center justify-end gap-2">
              <FocusModal.Close asChild>
                <Button size="small" variant="secondary">
                  Cancel
                </Button>
              </FocusModal.Close>
              <Button
                size="small"
                onClick={() => createCategoryMutation.mutate()}
                isLoading={createCategoryMutation.isPending}
                disabled={!categoryName || !categorySlug}
              >
                Save
              </Button>
            </div>
          </FocusModal.Header>
          <FocusModal.Body className="flex flex-col gap-4 p-6">
            <div className="flex flex-col gap-2">
              <Label>Name</Label>
              <Input value={categoryName} onChange={(e) => setCategoryName(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Slug</Label>
              <Input value={categorySlug} onChange={(e) => setCategorySlug(e.target.value)} />
            </div>
            <div className="flex flex-col gap-2">
              <Label>Description</Label>
              <Textarea value={categoryDescription} onChange={(e) => setCategoryDescription(e.target.value)} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2">
                <Label>Locale</Label>
                <Select value={categoryLocale} onValueChange={setCategoryLocale}>
                  <Select.Trigger>
                    <Select.Value />
                  </Select.Trigger>
                  <Select.Content>
                    {LOCALE_OPTIONS.map((option) => (
                      <Select.Item value={option.value} key={option.value}>
                        {option.label}
                      </Select.Item>
                    ))}
                  </Select.Content>
                </Select>
              </div>
              <div className="flex flex-col gap-2">
                <Label>Sort order</Label>
                <Input type="number" value={categorySortOrder} onChange={(e) => setCategorySortOrder(e.target.value)} />
              </div>
            </div>
          </FocusModal.Body>
        </FocusModal.Content>
      </FocusModal>

      <Toaster />
    </div>
  );
};

export const config = defineRouteConfig({
  label: "Blog",
  icon: ChatBubbleLeftRight,
});

export default BlogPage;
