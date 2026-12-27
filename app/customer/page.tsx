import { requireCustomer } from "@/lib/auth";
import { ShowcaseCollections } from "@/components/customer/ShowcaseCollections";
import { getShowcaseCategories } from "@/lib/showcase";

export const instant = false;

export default async function CustomerHomePage() {
  await requireCustomer();
  const categories = getShowcaseCategories();

  return (
    <>
      <section className="tl-hero">
        <span className="tl-eyebrow">YOUR CREATIVE SPACE</span>
        <h1>
          Discover
          <br />
          <span>Creativity.</span>
        </h1>
        <p>
          Explore finished clothing creations made by our PM GRAFICOS customers.
          Find inspiration for your next custom design.
        </p>
        <div className="tl-hero-meta">
          <span>25 finished pieces</span>
          <span>5 collections</span>
          <span>Studio made</span>
        </div>
      </section>

      <section>
        <div className="tl-catalog-heading">
          <div>
            <span className="tl-eyebrow">CUSTOMER SHOWCASE</span>
            <h2>Explore Collections</h2>
          </div>
          <span className="tl-catalog-note">DRAG TO EXPLORE →</span>
        </div>

        <ShowcaseCollections categories={categories} />
      </section>

      <section className="tl-message">
        <div className="tl-message-icon">✦</div>
        <div>
          <h3>Every design tells a story.</h3>
          <p>
            Tap any piece to see its details. Showcase items are for viewing
            only.
          </p>
        </div>
      </section>
    </>
  );
}
