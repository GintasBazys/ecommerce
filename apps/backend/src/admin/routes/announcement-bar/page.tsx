import { defineRouteConfig } from "@medusajs/admin-sdk";
import { ChatBubbleLeftRight } from "@medusajs/icons";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import {
  Button,
  Checkbox,
  Container,
  FocusModal,
  Heading,
  Input,
  Label,
  Text,
  Textarea,
  Toaster,
  toast,
} from "@medusajs/ui";
import { sdk } from "../../lib/sdk";

type AnnouncementMessage = {
  id: string;
  message: string;
  link_url?: string | null;
  is_active: boolean;
  starts_at?: string | null;
  ends_at?: string | null;
  sort_order: number;
  created_at: string;
};

type AnnouncementMessagesResponse = {
  announcement_messages: AnnouncementMessage[];
  count: number;
  limit: number;
  offset: number;
};

type AnnouncementFormState = {
  message: string;
  link_url: string;
  is_active: boolean;
  starts_at: string;
  ends_at: string;
  sort_order: string;
};

const emptyFormState: AnnouncementFormState = {
  message: "",
  link_url: "",
  is_active: true,
  starts_at: "",
  ends_at: "",
  sort_order: "0",
};

const toDateTimeLocalValue = (value?: string | null) => {
  if (!value) {
    return "";
  }

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "";
  }

  const timezoneOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 16);
};

const getFormStateFromMessage = (message: AnnouncementMessage): AnnouncementFormState => ({
  message: message.message,
  link_url: message.link_url || "",
  is_active: message.is_active,
  starts_at: toDateTimeLocalValue(message.starts_at),
  ends_at: toDateTimeLocalValue(message.ends_at),
  sort_order: String(message.sort_order ?? 0),
});

const buildPayload = (formState: AnnouncementFormState) => ({
  message: formState.message.trim(),
  link_url: formState.link_url.trim() ? formState.link_url.trim() : null,
  is_active: formState.is_active,
  starts_at: formState.starts_at || null,
  ends_at: formState.ends_at || null,
  sort_order: Number(formState.sort_order || 0),
});

const formatDateTime = (value?: string | null) => {
  if (!value) {
    return "Not scheduled";
  }

  return new Date(value).toLocaleString();
};

type AnnouncementFormFieldsProps = {
  formState: AnnouncementFormState;
  onChange: (updater: (current: AnnouncementFormState) => AnnouncementFormState) => void;
};

const AnnouncementFormFields = ({ formState, onChange }: AnnouncementFormFieldsProps) => {
  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label>Message</Label>
        <Textarea
          value={formState.message}
          onChange={(e) => onChange((current) => ({ ...current, message: e.target.value }))}
          rows={4}
        />
      </div>

      <div className="flex flex-col gap-2">
        <Label>Link URL</Label>
        <Input
          type="url"
          placeholder="https://example.com/collection"
          value={formState.link_url}
          onChange={(e) => onChange((current) => ({ ...current, link_url: e.target.value }))}
        />
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Starts at</Label>
          <Input
            type="datetime-local"
            value={formState.starts_at}
            onChange={(e) => onChange((current) => ({ ...current, starts_at: e.target.value }))}
          />
        </div>
        <div className="flex flex-col gap-2">
          <Label>Ends at</Label>
          <Input
            type="datetime-local"
            value={formState.ends_at}
            onChange={(e) => onChange((current) => ({ ...current, ends_at: e.target.value }))}
          />
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="flex flex-col gap-2">
          <Label>Sort order</Label>
          <Input
            type="number"
            value={formState.sort_order}
            onChange={(e) => onChange((current) => ({ ...current, sort_order: e.target.value }))}
          />
        </div>

        <div className="flex items-end">
          <label className="flex items-center gap-2">
            <Checkbox
              checked={formState.is_active}
              onCheckedChange={(checked) => onChange((current) => ({ ...current, is_active: checked === true }))}
            />
            <Text size="small" weight="plus">
              Active
            </Text>
          </label>
        </div>
      </div>
    </div>
  );
};

const AnnouncementBarPage = () => {
  const queryClient = useQueryClient();
  const [createOpen, setCreateOpen] = useState(false);
  const [editingMessage, setEditingMessage] = useState<AnnouncementMessage | null>(null);
  const [createFormState, setCreateFormState] = useState<AnnouncementFormState>(emptyFormState);
  const [editFormState, setEditFormState] = useState<AnnouncementFormState>(emptyFormState);

  const { data, isLoading } = useQuery<AnnouncementMessagesResponse>({
    queryKey: ["announcement-bar-messages"],
    queryFn: () => sdk.client.fetch("/admin/announcement-bar/messages"),
  });

  const messages = useMemo(() => data?.announcement_messages || [], [data?.announcement_messages]);

  const resetCreateForm = () => {
    setCreateFormState(emptyFormState);
  };

  const createMessageMutation = useMutation({
    mutationFn: () =>
      sdk.client.fetch("/admin/announcement-bar/messages", {
        method: "POST",
        body: buildPayload(createFormState),
      }),
    onSuccess: () => {
      toast.success("Message created");
      queryClient.invalidateQueries({ queryKey: ["announcement-bar-messages"] });
      resetCreateForm();
      setCreateOpen(false);
    },
    onError: () => {
      toast.error("Failed to create message");
    },
  });

  const updateMessageMutation = useMutation({
    mutationFn: (id: string) =>
      sdk.client.fetch(`/admin/announcement-bar/messages/${id}`, {
        method: "POST",
        body: buildPayload(editFormState),
      }),
    onSuccess: () => {
      toast.success("Message updated");
      queryClient.invalidateQueries({ queryKey: ["announcement-bar-messages"] });
      setEditingMessage(null);
      setEditFormState(emptyFormState);
    },
    onError: () => {
      toast.error("Failed to update message");
    },
  });

  const deleteMessageMutation = useMutation({
    mutationFn: (id: string) => sdk.client.fetch(`/admin/announcement-bar/messages/${id}`, { method: "DELETE" }),
    onSuccess: () => {
      toast.success("Message deleted");
      queryClient.invalidateQueries({ queryKey: ["announcement-bar-messages"] });
    },
    onError: () => {
      toast.error("Failed to delete message");
    },
  });

  const openEditModal = (message: AnnouncementMessage) => {
    setEditingMessage(message);
    setEditFormState(getFormStateFromMessage(message));
  };

  return (
    <>
      <Container>
        <div className="flex items-center justify-between px-6 py-4">
          <div className="flex flex-col gap-1">
            <Heading level="h2">Announcement bar</Heading>
            <Text size="small" className="text-ui-fg-subtle">
              Manage the sliding top messages shown in the storefront announcement bar.
            </Text>
          </div>
          <Button size="small" onClick={() => setCreateOpen(true)}>
            Add message
          </Button>
        </div>

        <div className="flex flex-col gap-3 px-6 pb-6">
          {isLoading ? (
            <Text size="small" className="text-ui-fg-subtle">
              Loading messages...
            </Text>
          ) : null}

          {!isLoading && messages.length === 0 ? (
            <Text size="small" className="text-ui-fg-subtle">
              No announcement messages yet.
            </Text>
          ) : null}

          {messages.map((message) => {
            return (
              <div
                key={message.id}
                className="bg-ui-bg-base border-ui-border-base flex flex-col gap-4 rounded-md border p-4"
              >
                <div className="flex flex-col gap-2">
                  <div className="flex items-start justify-between gap-4">
                    <Text size="small" weight="plus">
                      {message.message}
                    </Text>
                    <Text size="small" className={message.is_active ? "text-ui-fg-interactive" : "text-ui-fg-subtle"}>
                      {message.is_active ? "Active" : "Inactive"}
                    </Text>
                  </div>

                  <Text size="small" className="text-ui-fg-subtle">
                    Link: {message.link_url || "No link"}
                  </Text>
                  <Text size="small" className="text-ui-fg-subtle">
                    Starts: {formatDateTime(message.starts_at)}
                  </Text>
                  <Text size="small" className="text-ui-fg-subtle">
                    Ends: {formatDateTime(message.ends_at)}
                  </Text>
                  <Text size="small" className="text-ui-fg-subtle">
                    Sort order: {message.sort_order}
                  </Text>
                </div>

                <div className="flex items-center gap-2">
                  <Button size="small" variant="secondary" onClick={() => openEditModal(message)}>
                    Edit
                  </Button>
                  <Button
                    size="small"
                    variant="danger"
                    onClick={() => deleteMessageMutation.mutate(message.id)}
                    isLoading={deleteMessageMutation.isPending}
                    disabled={deleteMessageMutation.isPending}
                  >
                    Delete
                  </Button>
                </div>
              </div>
            );
          })}
        </div>
      </Container>

      <FocusModal open={createOpen} onOpenChange={setCreateOpen}>
        <FocusModal.Content>
          <div className="flex h-full flex-col overflow-hidden">
            <FocusModal.Header>
              <div className="flex items-center justify-end gap-x-2">
                <FocusModal.Close asChild>
                  <Button size="small" variant="secondary" disabled={createMessageMutation.isPending}>
                    Cancel
                  </Button>
                </FocusModal.Close>
                <Button
                  size="small"
                  onClick={() => createMessageMutation.mutate()}
                  isLoading={createMessageMutation.isPending}
                  disabled={createMessageMutation.isPending}
                >
                  Save
                </Button>
              </div>
            </FocusModal.Header>
            <FocusModal.Body className="flex-1 overflow-auto">
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6">
                <div className="flex flex-col gap-1">
                  <Heading level="h2">Create message</Heading>
                  <Text size="small" className="text-ui-fg-subtle">
                    Add a new message for the storefront announcement slider.
                  </Text>
                </div>
                <AnnouncementFormFields formState={createFormState} onChange={(updater) => setCreateFormState((current) => updater(current))} />
              </div>
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>

      <FocusModal open={Boolean(editingMessage)} onOpenChange={(open) => !open && setEditingMessage(null)}>
        <FocusModal.Content>
          <div className="flex h-full flex-col overflow-hidden">
            <FocusModal.Header>
              <div className="flex items-center justify-end gap-x-2">
                <FocusModal.Close asChild>
                  <Button size="small" variant="secondary" disabled={updateMessageMutation.isPending}>
                    Cancel
                  </Button>
                </FocusModal.Close>
                <Button
                  size="small"
                  onClick={() => editingMessage && updateMessageMutation.mutate(editingMessage.id)}
                  isLoading={updateMessageMutation.isPending}
                  disabled={updateMessageMutation.isPending || !editingMessage}
                >
                  Save
                </Button>
              </div>
            </FocusModal.Header>
            <FocusModal.Body className="flex-1 overflow-auto">
              <div className="mx-auto flex w-full max-w-3xl flex-col gap-6 px-6 py-6">
                <div className="flex flex-col gap-1">
                  <Heading level="h2">Edit message</Heading>
                  <Text size="small" className="text-ui-fg-subtle">
                    Update the message content, schedule, link, and ordering.
                  </Text>
                </div>
                <AnnouncementFormFields formState={editFormState} onChange={(updater) => setEditFormState((current) => updater(current))} />
              </div>
            </FocusModal.Body>
          </div>
        </FocusModal.Content>
      </FocusModal>

      <Toaster />
    </>
  );
};

export const config = defineRouteConfig({
  label: "Announcement Bar",
  icon: ChatBubbleLeftRight,
});

export default AnnouncementBarPage;
