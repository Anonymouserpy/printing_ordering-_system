"use client";

import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from "react";
import { markOrderMessagesRead, sendMessage } from "@/app/actions/messages";
import { usePolling } from "@/components/usePolling";
import type { ChatManager, MessageRecord } from "@/lib/types";

function ChatThread({
  managerId,
  managerName,
  currentUserId,
  orderId,
}: {
  managerId: number;
  managerName: string;
  currentUserId: number;
  orderId?: number | null;
}) {
  const [text, setText] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const {
    data: messages,
    error,
    refresh,
  } = usePolling<MessageRecord[]>(async () => {
    let url = `/api/poll/messages?managerId=${managerId}`;
    if (orderId) url += `&orderId=${orderId}`;
    const response = await fetch(url, { cache: "no-store" });
    if (!response.ok) throw new Error("Could not load messages.");
    return (await response.json()) as MessageRecord[];
  }, 2500);

  const list = messages ?? [];
  const lastMessageId =
    list.length > 0 ? list[list.length - 1].message_id : 0;

  useEffect(() => {
    if (!orderId) return;
    void markOrderMessagesRead(orderId);
  }, [orderId, list.length]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "end" });
  }, [lastMessageId]);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSendError(null);
    if (!text.trim()) {
      setSendError("Write a message first.");
      return;
    }
    const body = text;
    startTransition(async () => {
      const result = await sendMessage(managerId, body, orderId ?? undefined);
      if (result.error) {
        setSendError(result.error);
        return;
      }
      setText("");
      await refresh();
    });
  }

  return (
    <div className="space-y-2">
      <div className="tl-chat-thread">
        {messages === undefined ? (
          <p className="tl-chat-empty">Loading messages...</p>
        ) : list.length === 0 ? (
          <p className="tl-chat-empty">
            No messages yet. Send a message to {managerName}.
          </p>
        ) : (
          list.map((message) => {
            const mine = message.sender_id === currentUserId;
            return (
              <div
                key={message.message_id}
                className={`flex ${mine ? "justify-end" : "justify-start"} mb-2`}
              >
                <div
                  className={`tl-chat-bubble ${mine ? "mine" : "theirs"}`}
                >
                  {!mine && message.sender_name ? (
                    <p className="tl-chat-sender">{message.sender_name}</p>
                  ) : null}
                  <p className="whitespace-pre-line break-words">
                    {message.body}
                  </p>
                  <p className="tl-chat-time">
                    {new Date(message.created_at).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </p>
                </div>
              </div>
            );
          })
        )}
        <div ref={bottomRef} />
      </div>

      {error ? <p className="tl-chat-error">{error}</p> : null}
      {sendError ? <p className="tl-chat-error">{sendError}</p> : null}

      <form onSubmit={handleSubmit} className="flex gap-2 mt-2">
        <input
          type="text"
          value={text}
          onChange={(event) => setText(event.target.value)}
          disabled={pending}
          placeholder={`Message ${managerName}`}
          className="tl-chat-input min-w-0 flex-1 disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={pending}
          className="tl-chat-send disabled:opacity-50"
        >
          Send
        </button>
      </form>
    </div>
  );
}

export function ChatBox({
  currentUserId,
  managers,
  orderId,
  showHeader = true,
}: {
  currentUserId: number;
  managers: ChatManager[];
  orderId?: number | null;
  showHeader?: boolean;
}) {
  const [selectedId, setSelectedId] = useState<number>(
    () => managers[0]?.user_id ?? 0
  );
  const selectedManager =
    managers.find((manager) => manager.user_id === selectedId) ?? managers[0];

  return (
    <section className="tl-chat-shell">
      {showHeader ? (
        <div className="tl-chat-head">
          <h2>Chat with Manager</h2>
          {managers.length > 1 && selectedManager ? (
            <select
              value={selectedManager.user_id}
              onChange={(event) => setSelectedId(Number(event.target.value))}
              aria-label="Select manager"
              className="tl-chat-select"
            >
              {managers.map((manager) => (
                <option key={manager.user_id} value={manager.user_id}>
                  {manager.name}
                </option>
              ))}
            </select>
          ) : null}
        </div>
      ) : null}

      {selectedManager ? (
        <ChatThread
          key={selectedManager.user_id}
          managerId={selectedManager.user_id}
          managerName={selectedManager.name}
          currentUserId={currentUserId}
          orderId={orderId}
        />
      ) : (
        <p className="tl-chat-empty">
          No manager account is available right now.
        </p>
      )}
    </section>
  );
}
