import Link from "next/link";

export function AccessDenied({
  title,
  message,
  backHref = "/staff/ordered-items",
}: {
  title: string;
  message: string;
  backHref?: string;
}) {
  return (
    <div className="mx-auto max-w-md rounded-2xl bg-white p-6 text-center shadow-sm">
      <h1 className="mb-2 text-xl font-bold">{title}</h1>
      <p className="mb-4 text-sm text-zinc-600">{message}</p>
      <Link
        href={backHref}
        className="inline-block rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-700"
      >
        Go back
      </Link>
    </div>
  );
}
