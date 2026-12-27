import { requireAdmin } from "@/lib/auth";
import { getCustomerHomeContent } from "@/lib/customer-home";
import { saveCustomerHome } from "@/app/actions/admin-home";

export const instant = false;

export default async function AdminCustomerHomePage() {
  await requireAdmin();
  const content = await getCustomerHomeContent();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Customer Home Page</h1>
        <p className="text-sm text-zinc-600">
          Edit the hero text and showcase collections shown to customers.
        </p>
      </div>

      <form action={saveCustomerHome} className="space-y-6">
        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-500">
            Hero
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="block text-sm">
              <span className="font-medium text-zinc-700">Eyebrow</span>
              <input
                name="eyebrow"
                defaultValue={content.hero.eyebrow}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-zinc-700">Title line 1</span>
              <input
                name="titleLine1"
                defaultValue={content.hero.titleLine1}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm">
              <span className="font-medium text-zinc-700">Title line 2</span>
              <input
                name="titleLine2"
                defaultValue={content.hero.titleLine2}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium text-zinc-700">Subtitle</span>
              <textarea
                name="subtitle"
                defaultValue={content.hero.subtitle}
                rows={3}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              <span className="font-medium text-zinc-700">
                Meta lines (one per line)
              </span>
              <textarea
                name="meta"
                defaultValue={content.hero.meta.join("\n")}
                rows={3}
                className="mt-1 w-full rounded-lg border border-zinc-300 px-3 py-2 text-sm"
              />
            </label>
          </div>
        </section>

        <section className="rounded-xl border border-zinc-200 bg-white p-4 shadow-sm">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wide text-zinc-500">
            Showcase Collections (JSON)
          </h2>
          <textarea
            name="showcaseJson"
            defaultValue={JSON.stringify(content.categories, null, 2)}
            rows={24}
            className="w-full rounded-lg border border-zinc-300 px-3 py-2 font-mono text-xs"
          />
          <p className="mt-2 text-xs text-zinc-500">
            Edit the JSON above to change collections and items.
          </p>
        </section>

        <button
          type="submit"
          className="rounded-lg bg-zinc-900 px-4 py-2 text-sm font-semibold text-white hover:bg-zinc-800"
        >
          Save
        </button>
      </form>
    </div>
  );
}