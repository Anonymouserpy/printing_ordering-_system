"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Contact = { userId: number; name: string; email: string; role: string };
type Message = {
  messageId: number;
  body: string;
  createdAt: string;
  senderId: number;
  receiverId: number;
  sender: Contact;
  receiver: Contact;
};

export default function ChatBox({
  currentUserId,
  role,
  orderId,
  title = "Chat",
  className = "",
}: {
  currentUserId: number;
  role: string;
  orderId?: number;
  title?: string;
  className?: string;
}) {
  const oversight = role === "ADMIN";
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [selected, setSelected] = useState<number | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [text, setText] = useState("");
  const [error, setError] = useState("");
  const bottomRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(
    async (target?: number | null) => {
      try {
        if (oversight) {
          const res = await fetch("/api/messages?all=1");
          if (!res.ok) return;
          const data = await res.json();
          setMessages(data.messages ?? []);
          return;
        }
        if (target) {
          const res = await fetch(`/api/messages?withUser=${target}`);
          if (!res.ok) return;
          const data = await res.json();
          setMessages(data.messages ?? []);
          if ((data.contacts ?? []).length) setContacts(data.contacts);
        } else {
          const res = await fetch("/api/messages");
          if (!res.ok) return;
          const data = await res.json();
          const nextContacts: Contact[] = data.contacts ?? [];
          setContacts(nextContacts);
          if (nextContacts.length) {
            setSelected(nextContacts[0].userId);
          } else {
            setMessages(data.messages ?? []);
          }
        }
      } catch {
        // Ignore transient polling errors.
      }
    },
    [oversight]
  );

  useEffect(() => {
    load(selected);
    const timer = setInterval(() => load(selected), 4000);
    return () => clearInterval(timer);
  }, [load, selected]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!selected || !text.trim()) return;
    setError("");
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ receiverId: selected, body: text, orderId }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setError(data.error ?? "Could not send message.");
      return;
    }
    setText("");
    load(selected);
  }

  if (oversight) {
    return (
      <div className={`rounded-xl border border-slate-200 bg-white p-4 ${className}`}>
        <h2 className="font-bold text-slate-900">Messages oversight</h2>
        <p className="text-xs text-slate-500">All customer and manager conversations.</p>
        <div className="mt-3 max-h-[560px] space-y-2 overflow-y-auto">
          {messages.length === 0 && (
            <p className="text-sm text-slate-400">No messages yet.</p>
          )}
          {messages.map((m) => (
            <div key={m.messageId} className="rounded-lg bg-slate-50 p-3 text-sm">
              <p className="text-xs text-slate-500">
                <span className="font-semibold text-slate-700">{m.sender.name}</span>{" "}
                ({m.sender.role}) →{" "}
                <span className="font-semibold text-slate-700">{m.receiver.name}</span>{" "}
                ({m.receiver.role}) · {new Date(m.createdAt).toLocaleString()}
              </p>
              <p className="mt-1 text-slate-800">{m.body}</p>
            </div>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className={`flex flex-col rounded-xl border border-slate-200 bg-white ${className}`}>
      <div className="flex items-center justify-between gap-2 border-b border-slate-200 px-4 py-3">
        <div>
          <h2 className="font-bold text-slate-900">{title}</h2>
          <p className="text-xs text-slate-500">
            {selected
              ? `With ${contacts.find((c) => c.userId === selected)?.name ?? "user"}`
              : "No contact available"}
          </p>
        </div>
        {contacts.length > 1 && (
          <select
            value={selected ?? ""}
            onChange={(e) => setSelected(Number(e.target.value))}
            className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
          >
            {contacts.map((c) => (
              <option key={c.userId} value={c.userId}>
                {c.name} ({c.role})
              </option>
            ))}
          </select>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-2 overflow-y-auto p-4">
        {messages.length === 0 && (
          <p className="text-sm text-slate-400">No messages yet.</p>
        )}
        {messages.map((m) => {
          const mine = m.senderId === currentUserId;
          return (
            <div
              key={m.messageId}
              className={`max-w-[85%] rounded-xl px-3 py-2 text-sm ${
                mine
                  ? "ml-auto bg-sky-600 text-white"
                  : "bg-slate-100 text-slate-800"
              }`}
            >
              <p>{m.body}</p>
              <p className={`mt-1 text-[10px] ${mine ? "text-sky-100" : "text-slate-400"}`}>
                {m.sender.name} · {new Date(m.createdAt).toLocaleTimeString()}
              </p>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      <form onSubmit={send} className="border-t border-slate-200 p-3">
        {error && <p className="mb-1 text-xs text-red-600">{error}</p>}
        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder={selected ? "Type a message..." : "No recipient"}
            disabled={!selected}
            className="min-w-0 flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm outline-none focus:border-sky-500"
          />
          <button
            type="submit"
            disabled={!selected || !text.trim()}
            className="rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </form>
    </div>
  );
}
