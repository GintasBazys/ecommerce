import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import LinkExtension from "@tiptap/extension-link";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import { Button, Container, Heading, Input, Label, Select, Text, Textarea, Toaster, toast } from "@medusajs/ui";
import { sdk } from "../../../../lib/sdk";

type BlogPost = {
  id: string;
  title: string;
  slug: string;
  excerpt?: string | null;
  content_html: string;
  thumbnail?: string | null;
  thumbnail_file_id?: string | null;
  status: "draft" | "published" | "archived";
  category_id?: string | null;
  published_at?: string | null;
};

type UploadedThumbnail = {
  id: string;
  url: string;
};

type BlogCategory = {
  id: string;
  name: string;
};

type FieldErrors = {
  title?: string;
  slug?: string;
  contentHtml?: string;
};

const getErrorMessage = (error: unknown, fallback: string) => {
  if (error && typeof error === "object") {
    const maybeMessage = (error as { message?: unknown }).message;
    if (typeof maybeMessage === "string" && maybeMessage.trim().length > 0) {
      return maybeMessage;
    }

    const maybeResponseMessage = (error as { response?: { data?: { message?: unknown } } }).response?.data?.message;
    if (typeof maybeResponseMessage === "string" && maybeResponseMessage.trim().length > 0) {
      return maybeResponseMessage;
    }
  }

  return fallback;
};

const getPlainTextFromHtml = (html: string) => {
  return html.replace(/<[^>]*>/g, " ").replace(/&nbsp;/g, " ").trim();
};

const BlogPostEditorPage = () => {
  const params = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const isCreate = params.id === "new";
  const [didInitializeForm, setDidInitializeForm] = useState(false);

  const [title, setTitle] = useState("");
  const [slug, setSlug] = useState("");
  const [excerpt, setExcerpt] = useState("");
  const [contentHtml, setContentHtml] = useState("");
  const [thumbnail, setThumbnail] = useState("");
  const [thumbnailFileId, setThumbnailFileId] = useState("");
  const [pendingThumbnailFile, setPendingThumbnailFile] = useState<File | null>(null);
  const [pendingThumbnailPreviewUrl, setPendingThumbnailPreviewUrl] = useState("");
  const [status, setStatus] = useState<"draft" | "published" | "archived">("draft");
  const [categoryId, setCategoryId] = useState("");
  const [publishedAt, setPublishedAt] = useState("");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const fileInputRef = useRef<HTMLInputElement>(null);

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Underline,
      LinkExtension.configure({
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
      }),
    ],
    content: "<p></p>",
    editorProps: {
      attributes: {
        class:
          "min-h-[240px] p-4 text-sm leading-6 text-ui-fg-base focus:outline-none [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:my-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:my-3 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:my-2 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_a]:text-ui-fg-interactive [&_a]:underline",
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      const nextHtml = currentEditor.getHTML();
      setContentHtml(nextHtml);

      if (getPlainTextFromHtml(nextHtml).length > 0) {
        setFieldErrors((prev) => {
          if (!prev.contentHtml) {
            return prev;
          }

          return { ...prev, contentHtml: undefined };
        });
      }
    },
  });

  const { data: postData, isLoading: isLoadingPost } = useQuery<{ post: BlogPost }>({
    queryKey: ["blog-post", params.id],
    queryFn: () => sdk.client.fetch(`/admin/blog/posts/${params.id}`),
    enabled: Boolean(params.id && !isCreate),
  });

  const { data: categoriesData } = useQuery<{ categories: BlogCategory[] }>({
    queryKey: ["blog-categories", "editor"],
    queryFn: () =>
      sdk.client.fetch("/admin/blog/categories", {
        query: {
          limit: 100,
          offset: 0,
        },
      }),
  });

  useEffect(() => {
    if (didInitializeForm || isCreate || !postData?.post) {
      return;
    }

    setTitle(postData.post.title);
    setSlug(postData.post.slug);
    setExcerpt(postData.post.excerpt || "");
    setContentHtml(postData.post.content_html);
    setThumbnail(postData.post.thumbnail || "");
    setThumbnailFileId(postData.post.thumbnail_file_id || "");
    setStatus(postData.post.status);
    setCategoryId(postData.post.category_id || "");
    setPublishedAt(postData.post.published_at ? new Date(postData.post.published_at).toISOString().slice(0, 16) : "");
    editor?.commands.setContent(postData.post.content_html || "<p></p>");
    setDidInitializeForm(true);
  }, [didInitializeForm, editor, isCreate, postData]);

  useEffect(() => {
    return () => {
      if (pendingThumbnailPreviewUrl) {
        URL.revokeObjectURL(pendingThumbnailPreviewUrl);
      }
    };
  }, [pendingThumbnailPreviewUrl]);

  const categorySelectValue = useMemo(() => categoryId || "none", [categoryId]);

  const validateForm = () => {
    const nextErrors: FieldErrors = {};

    if (!title.trim()) {
      nextErrors.title = "Title is required";
    }

    if (!slug.trim()) {
      nextErrors.slug = "Slug is required";
    }

    if (!contentHtml || getPlainTextFromHtml(contentHtml).length === 0) {
      nextErrors.contentHtml = "Body is required";
    }

    setFieldErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const uploadThumbnailMutation = useMutation<UploadedThumbnail, Error, File>({
    mutationFn: async (file) => {
      const response = await sdk.admin.upload.create({ files: [file] });
      const uploadedFile = response.files?.[0];

      if (!uploadedFile?.url || !uploadedFile?.id) {
        throw new Error("Upload completed but no file URL was returned");
      }

      return {
        id: uploadedFile.id,
        url: uploadedFile.url,
      };
    },
  });

  const removeThumbnailMutation = useMutation({
    mutationFn: async () => {
      if (!thumbnail && !thumbnailFileId && !pendingThumbnailFile) {
        return;
      }

      if (pendingThumbnailFile) {
        return;
      }

      if (!isCreate && params.id) {
        await sdk.client.fetch<{ post: BlogPost }>(`/admin/blog/posts/${params.id}`, {
          method: "POST",
          body: {
            thumbnail: null,
            thumbnail_file_id: null,
          },
        });

        return;
      }

    },
    onSuccess: () => {
      if (pendingThumbnailPreviewUrl) {
        URL.revokeObjectURL(pendingThumbnailPreviewUrl);
      }

      if (pendingThumbnailFile) {
        setPendingThumbnailFile(null);
        setPendingThumbnailPreviewUrl("");
        toast.success("Pending thumbnail removed");
        return;
      }

      setThumbnail("");
      setThumbnailFileId("");

      if (!isCreate && params.id) {
        queryClient.invalidateQueries({ queryKey: ["blog-post", params.id] });
        queryClient.invalidateQueries({ queryKey: ["blog-posts"] });
      }

      toast.success("Thumbnail removed");
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to remove thumbnail"));
    },
  });

  const handleThumbnailSelect = (files: FileList | null) => {
    if (!files?.length) {
      return;
    }

    if (pendingThumbnailPreviewUrl) {
      URL.revokeObjectURL(pendingThumbnailPreviewUrl);
    }

    const file = files[0];
    const previewUrl = URL.createObjectURL(file);

    setPendingThumbnailFile(file);
    setPendingThumbnailPreviewUrl(previewUrl);

    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const handleSave = () => {
    if (!validateForm()) {
      toast.error("Please fill in required fields before saving");
      return;
    }

    saveMutation.mutate();
  };

  const handleSetLink = () => {
    if (!editor) {
      return;
    }

    const previousUrl = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Enter URL", previousUrl || "https://");

    if (url === null) {
      return;
    }

    if (!url.trim()) {
      editor.chain().focus().unsetLink().run();
      return;
    }

    editor.chain().focus().extendMarkRange("link").setLink({ href: url.trim() }).run();
  };

  const saveMutation = useMutation<{ post: BlogPost }, Error, void>({
    mutationFn: async () => {
      let nextThumbnail = thumbnail.trim() ? thumbnail.trim() : null;
      let nextThumbnailFileId = thumbnailFileId.trim() ? thumbnailFileId.trim() : null;

      if (pendingThumbnailFile) {
        const uploadedThumbnail = await uploadThumbnailMutation.mutateAsync(pendingThumbnailFile);
        nextThumbnail = uploadedThumbnail.url;
        nextThumbnailFileId = uploadedThumbnail.id;
      }

      const body = {
        title: title.trim(),
        slug: slug.trim(),
        excerpt: excerpt.trim() ? excerpt.trim() : null,
        content_html: contentHtml,
        thumbnail: nextThumbnail,
        thumbnail_file_id: nextThumbnailFileId,
        status,
        category_id: categoryId || null,
        published_at: publishedAt ? new Date(publishedAt).toISOString() : null,
      };

      if (isCreate) {
        return sdk.client.fetch<{ post: BlogPost }>("/admin/blog/posts", {
          method: "POST",
          body,
        });
      }

      return sdk.client.fetch<{ post: BlogPost }>(`/admin/blog/posts/${params.id}`, {
        method: "POST",
        body,
      });
    },
    onSuccess: (response: { post: BlogPost }) => {
      if (pendingThumbnailPreviewUrl) {
        URL.revokeObjectURL(pendingThumbnailPreviewUrl);
      }

      setPendingThumbnailFile(null);
      setPendingThumbnailPreviewUrl("");
      setThumbnail(response.post.thumbnail || "");
      setThumbnailFileId(response.post.thumbnail_file_id || "");

      toast.success(isCreate ? "Post created" : "Post updated");
      queryClient.invalidateQueries({ queryKey: ["blog-posts"] });

      if (isCreate) {
        navigate(`/blog/posts/${response.post.id}`);
        return;
      }

      queryClient.invalidateQueries({ queryKey: ["blog-post", params.id] });
    },
    onError: (error) => {
      toast.error(getErrorMessage(error, "Failed to save post"));
    },
  });

  if (!isCreate && isLoadingPost) {
    return (
      <Container>
        <Text size="small">Loading post...</Text>
      </Container>
    );
  }

  return (
    <Container>
      <div className="flex items-center justify-between px-6 py-4">
        <Heading level="h2">{isCreate ? "Create blog post" : "Edit blog post"}</Heading>
        <div className="flex items-center gap-2">
          <Button size="small" variant="secondary" asChild>
            <Link to="/blog">Back</Link>
          </Button>
          <Button
            size="small"
            onClick={handleSave}
            isLoading={saveMutation.isPending}
            disabled={saveMutation.isPending || uploadThumbnailMutation.isPending}
          >
            Save
          </Button>
        </div>
      </div>

      <div className="flex flex-col gap-4 px-6 pb-6">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>Title</Label>
            <Input
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (fieldErrors.title && e.target.value.trim()) {
                  setFieldErrors((prev) => ({ ...prev, title: undefined }));
                }
              }}
            />
            {fieldErrors.title ? <Text size="small" className="text-ui-fg-error">{fieldErrors.title}</Text> : null}
          </div>
          <div className="flex flex-col gap-2">
            <Label>Slug</Label>
            <Input
              value={slug}
              onChange={(e) => {
                setSlug(e.target.value);
                if (fieldErrors.slug && e.target.value.trim()) {
                  setFieldErrors((prev) => ({ ...prev, slug: undefined }));
                }
              }}
            />
            {fieldErrors.slug ? <Text size="small" className="text-ui-fg-error">{fieldErrors.slug}</Text> : null}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>Status</Label>
            <Select value={status} onValueChange={(value) => setStatus(value as "draft" | "published" | "archived") }>
              <Select.Trigger>
                <Select.Value />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="draft">Draft</Select.Item>
                <Select.Item value="published">Published</Select.Item>
                <Select.Item value="archived">Archived</Select.Item>
              </Select.Content>
            </Select>
          </div>
          <div className="flex flex-col gap-2">
            <Label>Category</Label>
            <Select value={categorySelectValue} onValueChange={(value) => setCategoryId(value === "none" ? "" : value)}>
              <Select.Trigger>
                <Select.Value placeholder="No category" />
              </Select.Trigger>
              <Select.Content>
                <Select.Item value="none">No category</Select.Item>
                {(categoriesData?.categories || []).map((category) => {
                  return (
                    <Select.Item value={category.id} key={category.id}>
                      {category.name}
                    </Select.Item>
                  );
                })}
              </Select.Content>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>Published at</Label>
            <Input type="datetime-local" value={publishedAt} onChange={(e) => setPublishedAt(e.target.value)} />
          </div>
          <div className="flex flex-col gap-2">
            <Label>Thumbnail</Label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/gif,image/webp,image/heic,image/svg+xml"
              onChange={(e) => handleThumbnailSelect(e.target.files)}
              hidden
            />
            <div className="flex items-center gap-2">
                <Button
                  size="small"
                  variant="secondary"
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  isLoading={saveMutation.isPending && uploadThumbnailMutation.isPending}
                  disabled={uploadThumbnailMutation.isPending || removeThumbnailMutation.isPending}
                >
                  Upload image
                </Button>
              {thumbnail || pendingThumbnailFile ? (
                <Button
                  size="small"
                  variant="secondary"
                  type="button"
                  onClick={() => removeThumbnailMutation.mutate()}
                  isLoading={removeThumbnailMutation.isPending}
                  disabled={uploadThumbnailMutation.isPending || removeThumbnailMutation.isPending}
                >
                  Remove
                </Button>
              ) : null}
            </div>
            {pendingThumbnailFile ? (
              <>
                <Text size="small" className="text-ui-fg-subtle">Pending upload: {pendingThumbnailFile.name}</Text>
                <img
                  src={pendingThumbnailPreviewUrl}
                  alt="Pending thumbnail preview"
                  className="border-ui-border-base h-20 w-20 rounded-md border object-cover"
                />
              </>
            ) : thumbnail ? (
              <>
                <Text size="small" className="text-ui-fg-subtle">{thumbnail}</Text>
                <img
                  src={thumbnail}
                  alt="Thumbnail preview"
                  className="border-ui-border-base h-20 w-20 rounded-md border object-cover"
                />
              </>
            ) : (
              <Text size="small" className="text-ui-fg-subtle">No thumbnail selected.</Text>
            )}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <Label>Excerpt</Label>
          <Textarea value={excerpt} onChange={(e) => setExcerpt(e.target.value)} />
        </div>

        <div className="flex flex-col gap-2">
          <Label>Body</Label>
          <div className="bg-ui-bg-field border-ui-border-base overflow-hidden rounded-md border">
            <div className="bg-ui-bg-subtle border-ui-border-base flex flex-wrap items-center gap-2 border-b p-2">
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={() => editor?.chain().focus().setParagraph().run()}
              >
                Paragraph
              </button>
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={() => editor?.chain().focus().toggleHeading({ level: 2 }).run()}
              >
                H2
              </button>
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={() => editor?.chain().focus().toggleBold().run()}
              >
                Bold
              </button>
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={() => editor?.chain().focus().toggleItalic().run()}
              >
                Italic
              </button>
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={() => editor?.chain().focus().toggleUnderline().run()}
              >
                Underline
              </button>
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={() => editor?.chain().focus().toggleBulletList().run()}
              >
                Bullet list
              </button>
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={() => editor?.chain().focus().toggleOrderedList().run()}
              >
                Numbered list
              </button>
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base rounded-md border px-2 py-1 text-xs"
                onClick={handleSetLink}
              >
                Link
              </button>
            </div>
            <EditorContent editor={editor} />
          </div>
          {fieldErrors.contentHtml ? <Text size="small" className="text-ui-fg-error">{fieldErrors.contentHtml}</Text> : null}
        </div>
      </div>

      <Toaster />
    </Container>
  );
};

export default BlogPostEditorPage;
