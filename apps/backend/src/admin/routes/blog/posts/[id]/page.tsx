import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import ImageExtension from "@tiptap/extension-image";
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
  author_name?: string | null;
  locale?: string | null;
  images?: BlogPostImage[];
};

// Storefront locales; "all" stores null so the post is shown in every locale.
const LOCALE_OPTIONS = [
  { value: "all", label: "All locales" },
  { value: "en", label: "English" },
  { value: "lt", label: "Lithuanian" },
];

type UploadedThumbnail = {
  id: string;
  url: string;
};

type UploadedInlineImage = {
  id: string;
  url: string;
};

type BlogPostImage = {
  id?: string;
  file_id: string;
  url: string;
};

type BlogCategory = {
  id: string;
  name: string;
  locale?: string | null;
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

const BlogImageExtension = ImageExtension.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      "data-file-id": {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-file-id"),
        renderHTML: (attributes: Record<string, unknown>) => {
          const fileId = attributes["data-file-id"];

          if (!fileId || typeof fileId !== "string") {
            return {};
          }

          return { "data-file-id": fileId };
        },
      },
    };
  },
});

const extractInlineImagesFromHtml = (html: string): BlogPostImage[] => {
  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");
  const imageByFileId = new Map<string, BlogPostImage>();

  doc.querySelectorAll("img[data-file-id]").forEach((image) => {
    const fileId = image.getAttribute("data-file-id")?.trim();
    const url = image.getAttribute("src")?.trim();

    if (!fileId || !url) {
      return;
    }

    imageByFileId.set(fileId, {
      file_id: fileId,
      url,
    });
  });

  return Array.from(imageByFileId.values());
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
  const [uploadedInlineImages, setUploadedInlineImages] = useState<UploadedInlineImage[]>([]);
  const [selectedInlineImageFileId, setSelectedInlineImageFileId] = useState<string | null>(null);
  const [status, setStatus] = useState<"draft" | "published" | "archived">("draft");
  const [categoryId, setCategoryId] = useState("");
  const [publishedAt, setPublishedAt] = useState("");
  const [authorName, setAuthorName] = useState("");
  const [locale, setLocale] = useState("all");
  const [fieldErrors, setFieldErrors] = useState<FieldErrors>({});
  const fileInputRef = useRef<HTMLInputElement>(null);
  const editorRef = useRef<ReturnType<typeof useEditor>>(null);

  const uploadInlineImageMutation = useMutation<UploadedInlineImage, Error, File>({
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

  const uploadAndInsertInlineImages = async (files: File[]) => {
    const imageFiles = files.filter((file) => file.type.startsWith("image/"));

    if (!imageFiles.length) {
      return;
    }

    try {
      for (const file of imageFiles) {
        const uploadedImage = await uploadInlineImageMutation.mutateAsync(file);

        setUploadedInlineImages((prev) => {
          if (prev.some((image) => image.id === uploadedImage.id)) {
            return prev;
          }

          return [...prev, uploadedImage];
        });

        (editorRef.current?.chain().focus() as { setImage: (attrs: Record<string, string>) => { run: () => void } } | undefined)?.setImage({
          src: uploadedImage.url,
          alt: file.name,
          "data-file-id": uploadedImage.id,
        }).run();
      }

      toast.success(imageFiles.length === 1 ? "Image pasted" : "Images pasted");
    } catch (error) {
      toast.error(getErrorMessage(error, "Failed to upload pasted image"));
    }
  };

  const editor = useEditor({
    extensions: [
      StarterKit.configure({
        heading: {
          levels: [1, 2, 3],
        },
      }),
      Underline,
      BlogImageExtension.configure({
        allowBase64: false,
      }),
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
          "min-h-[240px] p-4 text-sm leading-6 text-ui-fg-base focus:outline-none [&_h1]:text-xl [&_h1]:font-semibold [&_h1]:my-3 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:my-3 [&_h3]:text-base [&_h3]:font-semibold [&_h3]:my-2 [&_p]:my-2 [&_ul]:my-2 [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:my-2 [&_ol]:list-decimal [&_ol]:pl-6 [&_img]:my-3 [&_img]:max-w-full [&_img]:rounded-md [&_img]:border [&_img]:border-ui-border-base [&_a]:text-ui-fg-interactive [&_a]:underline",
      },
      handlePaste: (_view, event) => {
        const files = Array.from(event.clipboardData?.files || []).filter((file) => file.type.startsWith("image/"));

        if (!files.length) {
          return false;
        }

        event.preventDefault();
        void uploadAndInsertInlineImages(files);
        return true;
      },
      handleDrop: (_view, event) => {
        const files = Array.from(event.dataTransfer?.files || []).filter((file) => file.type.startsWith("image/"));

        if (!files.length) {
          return false;
        }

        event.preventDefault();
        void uploadAndInsertInlineImages(files);
        return true;
      },
    },
    onSelectionUpdate: ({ editor: currentEditor }) => {
      const selection = currentEditor.state.selection as { node?: { type?: { name?: string }; attrs?: Record<string, unknown> } };
      const node = selection.node;

      if (node?.type?.name !== "image") {
        setSelectedInlineImageFileId(null);
        return;
      }

      const fileId = node.attrs?.["data-file-id"];
      setSelectedInlineImageFileId(typeof fileId === "string" ? fileId : null);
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

  useEffect(() => {
    editorRef.current = editor;
  }, [editor]);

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
    setAuthorName(postData.post.author_name || "");
    setLocale(postData.post.locale || "all");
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

  const handleRemoveSelectedInlineImage = () => {
    if (!editor || !selectedInlineImageFileId) {
      toast.error("Select an image in the body first");
      return;
    }

    editor.chain().focus().deleteSelection().run();
    setSelectedInlineImageFileId(null);
    toast.success("Image removed. Save the post to delete it from storage.");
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

      const inlineImages = extractInlineImagesFromHtml(contentHtml);
      const inlineImageFileIds = new Set(inlineImages.map((image) => image.file_id));
      const deletedInlineImageFileIds = uploadedInlineImages
        .filter((image) => !inlineImageFileIds.has(image.id))
        .map((image) => image.id);

      const body = {
        title: title.trim(),
        slug: slug.trim(),
        excerpt: excerpt.trim() ? excerpt.trim() : null,
        content_html: contentHtml,
        thumbnail: nextThumbnail,
        thumbnail_file_id: nextThumbnailFileId,
        images: inlineImages,
        deleted_inline_image_file_ids: deletedInlineImageFileIds,
        status,
        category_id: categoryId || null,
        author_name: authorName.trim() || null,
        locale: locale === "all" ? null : locale,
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
      setUploadedInlineImages([]);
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
            disabled={saveMutation.isPending || uploadThumbnailMutation.isPending || uploadInlineImageMutation.isPending}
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
                      {category.locale ? `${category.name} (${category.locale.toUpperCase()})` : category.name}
                    </Select.Item>
                  );
                })}
              </Select.Content>
            </Select>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="flex flex-col gap-2">
            <Label>Locale</Label>
            <Select value={locale} onValueChange={setLocale}>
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
            <Label>Author</Label>
            <Input value={authorName} placeholder="Shown as the byline" onChange={(e) => setAuthorName(e.target.value)} />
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
              <button
                type="button"
                className="bg-ui-bg-base border-ui-border-base disabled:text-ui-fg-disabled rounded-md border px-2 py-1 text-xs"
                onClick={handleRemoveSelectedInlineImage}
                disabled={!selectedInlineImageFileId}
              >
                Remove image
              </button>
              {uploadInlineImageMutation.isPending ? (
                <Text size="small" className="text-ui-fg-subtle">Uploading image...</Text>
              ) : null}
            </div>
            <EditorContent editor={editor} />
          </div>
          <Text size="small" className="text-ui-fg-subtle">
            Paste or drop images into the body. Removed saved images are deleted from storage only after saving.
          </Text>
          {fieldErrors.contentHtml ? <Text size="small" className="text-ui-fg-error">{fieldErrors.contentHtml}</Text> : null}
        </div>
      </div>

      <Toaster />
    </Container>
  );
};

export default BlogPostEditorPage;
