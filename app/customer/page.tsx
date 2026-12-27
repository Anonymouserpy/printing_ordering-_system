import { requireCustomer } from "@/lib/auth";
import { ShowcaseCollections } from "@/components/customer/ShowcaseCollections";
import { getCustomerHomeContent } from "@/lib/customer-home";

export const instant = false;

export default async function CustomerHomePage() {
  await requireCustomer();
  const content = await getCustomerHomeContent();

  return (
    <>
      <section className="tl-hero">
        <span className="tl-eyebrow">{content.hero.eyebrow}</span>
        <h1>
          {content.hero.titleLine1}
          <br />
          <span>{content.hero.titleLine2}</span>
        </h1>
        <p>{content.hero.subtitle}</p>
        <div className="tl-hero-meta">
          {content.hero.meta.map((item, index) => (
            <span key={index}>{item}</span>
          ))}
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

        <ShowcaseCollections categories={content.categories} />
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