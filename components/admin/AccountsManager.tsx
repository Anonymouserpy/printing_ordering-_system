"use client";

import { useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import {
  createAccount,
  resetAccountPassword,
  setAccountActive,
  updateStaffAccount,
} from "@/app/actions/admin";
import { formatDate } from "@/lib/workflow";
import type { AccountRecord, ProductionRole } from "@/lib/types";

export function AccountsManager({
  accounts,
  staffRoleOptions,
  currentUserId,
}: {
  accounts: AccountRecord[];
  staffRoleOptions: ProductionRole[];
  currentUserId: number;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  // Create account modal and form state
  const [createOpen, setCreateOpen] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [roles, setRoles] = useState<ProductionRole[]>([]);

  // Edit staff modal state
  const [editAccount, setEditAccount] = useState<AccountRecord | null>(null);
  const [editName, setEditName] = useState("");
  const [editEmail, setEditEmail] = useState("");
  const [editRoles, setEditRoles] = useState<ProductionRole[]>([]);
  const [resetOpen, setResetOpen] = useState(false);
  const [newPassword, setNewPassword] = useState("");

  useEffect(() => {
    if (!createOpen && !editAccount) return;
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") {
        setCreateOpen(false);
        setEditAccount(null);
      }
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [createOpen, editAccount]);

  function toggleRole(list: ProductionRole[], value: ProductionRole) {
    return list.includes(value)
      ? list.filter((item) => item !== value)
      : [...list, value];
  }

  function handleCreate(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await createAccount({
        name,
        email,
        password,
        role: "STAFF",
        roles,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setName("");
      setEmail("");
      setPassword("");
      setRoles([]);
      setCreateOpen(false);
      setMessage("Account created.");
      router.refresh();
    });
  }

  function handleToggleActive(account: AccountRecord) {
    setError(null);
    setMessage(null);
    startTransition(async () => {
      const result = await setAccountActive(
        account.user_id,
        !account.is_active
      );
      if (result.error) {
        setError(result.error);
        return;
      }
      setMessage(
        `${account.name} is now ${account.is_active ? "inactive" : "active"}.`
      );
      router.refresh();
    });
  }

  function openEdit(account: AccountRecord) {
    setError(null);
    setMessage(null);
    setEditAccount(account);
    setEditName(account.name);
    setEditEmail(account.email);
    setEditRoles(account.roles);
    setResetOpen(false);
    setNewPassword("");
  }

  function handleResetPassword(account: AccountRecord) {
    setError(null);
    setMessage(null);
    if (newPassword.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    startTransition(async () => {
      const result = await resetAccountPassword(account.user_id, newPassword);
      if (result.error) {
        setError(result.error);
        return;
      }
      setNewPassword("");
      setResetOpen(false);
      setEditAccount(null);
      setMessage(`Password reset for ${account.name}.`);
      router.refresh();
    });
  }

  function handleEdit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editAccount) return;
    setError(null);
    setMessage(null);
    const account = editAccount;
    startTransition(async () => {
      const result = await updateStaffAccount(account.user_id, {
        name: editName,
        email: editEmail,
        roles: editRoles,
      });
      if (result.error) {
        setError(result.error);
        return;
      }
      setEditAccount(null);
      setMessage(`Account updated for ${editName.trim()}.`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error && !createOpen && !editAccount ? (
        <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      {message ? (
        <p className="rounded-lg bg-green-50 px-3 py-2 text-sm text-green-700">
          {message}
        </p>
      ) : null}

      <div className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold uppercase tracking-wide text-zinc-500">
            Staff Accounts ({accounts.length})
          </h2>
          <button
            type="button"
            onClick={() => {
              setError(null);
              setMessage(null);
              setCreateOpen(true);
            }}
            className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
          >
            + Create staff account
          </button>
        </div>
        {accounts.length === 0 ? (
          <p className="rounded-xl border border-zinc-200 bg-white p-6 text-center text-sm text-zinc-500">
            No staff accounts yet.
          </p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {accounts.map((account) => {
              const isSelf = account.user_id === currentUserId;
              const initials =
                account.name
                  .trim()
                  .split(/\s+/)
                  .map((part) => part[0])
                  .slice(0, 2)
                  .join("") || "?";
              return (
                <div
                  key={account.user_id}
                  className="flex flex-col rounded-xl border border-zinc-200 bg-white p-4 shadow-sm"
                >
                  <div className="flex items-start gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-zinc-900 text-sm font-bold uppercase text-white">
                      {initials}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="truncate font-bold">{account.name}</p>
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            account.is_active
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-zinc-200 text-zinc-600"
                          }`}
                        >
                          {account.is_active ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="truncate text-sm text-zinc-600">
                        {account.email}
                      </p>
                      <p className="text-xs text-zinc-500">
                        Created {formatDate(account.created_at)}
                      </p>
                    </div>
                  </div>

                  <div className="mt-3 flex-1 rounded-lg bg-zinc-50 p-3">
                    <p className="text-xs font-semibold uppercase tracking-wide text-zinc-500">
                      Production roles
                    </p>
                    {account.roles.length > 0 ? (
                      <div className="mt-1.5 flex flex-wrap gap-1.5">
                        {account.roles.map((role) => (
                          <span
                            key={role}
                            className="rounded-full bg-blue-100 px-2.5 py-0.5 text-xs font-semibold text-blue-800"
                          >
                            {role}
                          </span>
                        ))}
                      </div>
                    ) : (
                      <p className="mt-1.5 text-xs text-zinc-500">
                        No production roles
                      </p>
                    )}
                  </div>

                  <div className="mt-3 flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => openEdit(account)}
                      className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      disabled={pending || isSelf}
                      title={
                        isSelf
                          ? "You cannot deactivate your own account."
                          : undefined
                      }
                      onClick={() => handleToggleActive(account)}
                      className={`rounded-lg px-3 py-1.5 text-sm font-semibold disabled:opacity-50 ${
                        account.is_active
                          ? "bg-red-600 text-white hover:bg-red-700"
                          : "bg-green-600 text-white hover:bg-green-700"
                      }`}
                    >
                      {account.is_active ? "Deactivate" : "Activate"}
                    </button>
                  </div>

                </div>
              );
            })}
          </div>
        )}
      </div>

      {createOpen ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setCreateOpen(false)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Create account"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Create Staff Account</h2>
                <p className="text-xs text-zinc-500">
                  Add a staff account and choose its production roles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="rounded-lg px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {error ? (
              <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <form onSubmit={handleCreate} className="space-y-3">
              <div>
                <label
                  htmlFor="account-name"
                  className="mb-1 block text-sm font-medium"
                >
                  Name
                </label>
                <input
                  id="account-name"
                  value={name}
                  onChange={(event) => setName(event.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="account-email"
                  className="mb-1 block text-sm font-medium"
                >
                  Email
                </label>
                <input
                  id="account-email"
                  type="email"
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="account-password"
                  className="mb-1 block text-sm font-medium"
                >
                  Password
                </label>
                <input
                  id="account-password"
                  type="password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  required
                  minLength={6}
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <p className="mb-1 text-sm font-medium">Production roles</p>
                <div className="flex flex-wrap gap-3">
                  {staffRoleOptions.map((option) => (
                    <label
                      key={option}
                      className="flex items-center gap-1.5 text-sm text-zinc-700"
                    >
                      <input
                        type="checkbox"
                        checked={roles.includes(option)}
                        onChange={() =>
                          setRoles((list) => toggleRole(list, option))
                        }
                      />
                      {option}
                    </label>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
                >
                  {pending ? "Creating..." : "Create account"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setCreateOpen(false);
                    setError(null);
                  }}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {editAccount ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setEditAccount(null)}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Edit staff account"
            onClick={(event) => event.stopPropagation()}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-5 shadow-xl"
          >
            <div className="mb-4 flex items-start justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold">Edit Staff Account</h2>
                <p className="text-xs text-zinc-500">
                  Change the name, email or production roles.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditAccount(null)}
                className="rounded-lg px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100"
                aria-label="Close"
              >
                ✕
              </button>
            </div>

            {error ? (
              <p className="mb-3 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </p>
            ) : null}

            <form onSubmit={handleEdit} className="space-y-3">
              <div>
                <label
                  htmlFor="edit-staff-name"
                  className="mb-1 block text-sm font-medium"
                >
                  Name
                </label>
                <input
                  id="edit-staff-name"
                  value={editName}
                  onChange={(event) => setEditName(event.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="edit-staff-email"
                  className="mb-1 block text-sm font-medium"
                >
                  Email
                </label>
                <input
                  id="edit-staff-email"
                  type="email"
                  value={editEmail}
                  onChange={(event) => setEditEmail(event.target.value)}
                  required
                  className="w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <p className="mb-1 text-sm font-medium">Production roles</p>
                <div className="flex flex-wrap gap-3">
                  {staffRoleOptions.map((option) => (
                    <label
                      key={option}
                      className="flex items-center gap-1.5 text-sm text-zinc-700"
                    >
                      <input
                        type="checkbox"
                        checked={editRoles.includes(option)}
                        onChange={() =>
                          setEditRoles((list) => toggleRole(list, option))
                        }
                      />
                      {option}
                    </label>
                  ))}
                </div>
              </div>

              <div className="rounded-lg border border-zinc-200 p-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-medium">Password</p>
                    <p className="text-xs text-zinc-500">
                      Set a new password for this staff account.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setResetOpen((open) => !open);
                      setNewPassword("");
                      setError(null);
                    }}
                    className="rounded-lg border border-zinc-300 px-3 py-1.5 text-sm font-medium hover:bg-zinc-100"
                  >
                    {resetOpen ? "Cancel" : "Reset password"}
                  </button>
                </div>
                {resetOpen ? (
                  <div className="mt-3 flex flex-col gap-2 sm:flex-row">
                    <input
                      id="edit-staff-password"
                      type="password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      minLength={6}
                      placeholder="New password (at least 6 characters)"
                      className="flex-1 rounded-lg border border-zinc-300 px-3 py-2 text-sm"
                    />
                    <button
                      type="button"
                      disabled={pending}
                      onClick={() => handleResetPassword(editAccount)}
                      className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
                    >
                      Save password
                    </button>
                  </div>
                ) : null}
              </div>

              <div className="flex flex-wrap gap-2 pt-1">
                <button
                  type="submit"
                  disabled={pending}
                  className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700 disabled:opacity-50"
                >
                  {pending ? "Saving..." : "Save changes"}
                </button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => {
                    setEditAccount(null);
                    setError(null);
                  }}
                  className="rounded-lg border border-zinc-300 px-4 py-2 text-sm font-medium hover:bg-zinc-100 disabled:opacity-50"
                >
                  Cancel
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}
    </div>
  );
}
