"use client";

import { useCurrentUser } from "@/app/components/AppShell";
import ChatBox from "@/app/components/ChatBox";

export default function MessagesPage() {
  const user = useCurrentUser();

  return (
    <div className="space-y-4">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Messages</h1>
        <p className="text-sm text-slate-500">
          {user.role === "ADMIN"
            ? "Read all customer and manager conversations."
            : "Chat with customers about their orders."}
        </p>
      </div>
      <ChatBox
        currentUserId={user.id}
        role={user.role}
        title={user.role === "ADMIN" ? "Messages oversight" : "Customer Chat"}
        className="h-[620px]"
      />
    </div>
  );
}
