/**
 * Isolated showcase data source for the customer gallery.
 * These entries are NOT orders: no customer, payment or production records exist for them.
 */

export type ShowcaseCategoryId = "shorts" | "hoodies" | "t-shirts" | "polo-shirts" | "jackets";

export type ShowcaseItem = {
  id: string;
  name: string;
  category: ShowcaseCategoryId;
  description: string;
  image: string;
  fabric: string;
  print: string;
  placement: string;
  colorway: string;
};

export type ShowcaseCategory = {
  id: ShowcaseCategoryId;
  name: string;
  caption: string;
  description: string;
  items: ShowcaseItem[];
};

export const SHOWCASE_CATEGORIES: Omit<ShowcaseCategory, "items">[] = [
  {
    id: "shorts",
    name: "Shorts",
    caption: "COLLECTION 01",
    description: "Finished shorts built for training days and warm weekends.",
  },
  {
    id: "hoodies",
    name: "Hoodies",
    caption: "COLLECTION 02",
    description: "Heavyweight layers with printed and embroidered detail.",
  },
  {
    id: "t-shirts",
    name: "T-shirts",
    caption: "COLLECTION 03",
    description: "Everyday tees finished with studio artwork and typography.",
  },
  {
    id: "polo-shirts",
    name: "Polo Shirts",
    caption: "COLLECTION 04",
    description: "Clean collars with crests, stitching and tonal prints.",
  },
  {
    id: "jackets",
    name: "Jackets",
    caption: "COLLECTION 05",
    description: "Outerwear completed with bold backs and matte hardware.",
  },
];

const items: ShowcaseItem[] = [
  // Shorts
  {
    id: "shorts-orbit-trail",
    name: "Orbit Trail Shorts",
    category: "shorts",
    description:
      "Basketball-length shorts in matte charcoal with a tonal violet orbit print on the left leg.",
    image: "/showcase/shorts-01.jpg",
    fabric: "Polyester Dri-Fit",
    print: "Screen print",
    placement: "Left leg",
    colorway: "Matte charcoal / violet",
  },
  {
    id: "shorts-bloom-court",
    name: "Bloom Court Shorts",
    category: "shorts",
    description:
      "Light lavender casual shorts finished with a small cosmic bloom print at the hem.",
    image: "/showcase/shorts-02.jpg",
    fabric: "Cotton Jersey",
    print: "Digital print",
    placement: "Front hem",
    colorway: "Lavender / white",
  },
  {
    id: "shorts-static-mesh",
    name: "Static Mesh Shorts",
    category: "shorts",
    description:
      "Deep violet mesh shorts with contrast piping and a soft brushed waistband.",
    image: "/showcase/shorts-03.jpg",
    fabric: "Polyester Mesh",
    print: "Piping detail",
    placement: "Side seam",
    colorway: "Deep violet / white",
  },
  {
    id: "shorts-cascade-track",
    name: "Cascade Track Shorts",
    category: "shorts",
    description:
      "Matte black track shorts with a soft violet gradient stripe and zip pocket.",
    image: "/showcase/shorts-04.jpg",
    fabric: "Polyester Twill",
    print: "Gradient stripe",
    placement: "Side panel",
    colorway: "Matte black / violet",
  },
  {
    id: "shorts-nova-fleece",
    name: "Nova Fleece Shorts",
    category: "shorts",
    description:
      "Heather fleece shorts with a small embroidered star and ribbed drawcord.",
    image: "/showcase/shorts-05.jpg",
    fabric: "Cotton Fleece",
    print: "Embroidery",
    placement: "Right thigh",
    colorway: "Heather grey violet",
  },

  // Hoodies
  {
    id: "hoodies-lunar-pullover",
    name: "Lunar Pullover Hoodie",
    category: "hoodies",
    description:
      "Oversized pullover in deep violet with a soft silver moon motif on the chest.",
    image: "/showcase/hoodie-01.jpg",
    fabric: "Cotton Fleece",
    print: "Screen print",
    placement: "Chest",
    colorway: "Deep violet / silver",
  },
  {
    id: "hoodies-violet-fade",
    name: "Violet Fade Hoodie",
    category: "hoodies",
    description:
      "Charcoal hoodie with a smooth violet ombre fade across the chest panel.",
    image: "/showcase/hoodie-02.jpg",
    fabric: "Cotton Fleece",
    print: "Ombre dye",
    placement: "Full front",
    colorway: "Charcoal / violet",
  },
  {
    id: "hoodies-gridline-oversized",
    name: "Gridline Oversized Hoodie",
    category: "hoodies",
    description:
      "Light lilac oversized hoodie finished with a fine thin-line grid print.",
    image: "/showcase/hoodie-03.jpg",
    fabric: "Cotton Jersey",
    print: "Digital print",
    placement: "Chest and sleeve",
    colorway: "Lilac / violet",
  },
  {
    id: "hoodies-aurora-zip",
    name: "Aurora Zip Hoodie",
    category: "hoodies",
    description:
      "Deep plum zip hoodie with an abstract aurora print across the back.",
    image: "/showcase/hoodie-04.jpg",
    fabric: "Cotton Fleece",
    print: "Digital print",
    placement: "Full back",
    colorway: "Deep plum / violet",
  },
  {
    id: "hoodies-eclipse-heavy",
    name: "Eclipse Heavyweight Hoodie",
    category: "hoodies",
    description:
      "Heavyweight black hoodie with a soft violet eclipse circle printed on the chest.",
    image: "/showcase/hoodie-05.jpg",
    fabric: "Heavy Cotton Fleece",
    print: "Puff print",
    placement: "Chest",
    colorway: "Matte black / violet",
  },

  // T-shirts
  {
    id: "tees-cosmos-classic",
    name: "Cosmos Classic Tee",
    category: "t-shirts",
    description:
      "Classic cotton tee in matte white with a small violet starburst on the chest.",
    image: "/showcase/tshirt-01.jpg",
    fabric: "Cotton Jersey",
    print: "Screen print",
    placement: "Chest",
    colorway: "Off white / violet",
  },
  {
    id: "tees-signal-halftone",
    name: "Signal Halftone Tee",
    category: "t-shirts",
    description:
      "Lavender tee carrying an abstract halftone pattern in deep violet ink.",
    image: "/showcase/tshirt-02.jpg",
    fabric: "Cotton Jersey",
    print: "Digital print",
    placement: "Centre front",
    colorway: "Lavender / deep violet",
  },
  {
    id: "tees-nebula-wash",
    name: "Nebula Wash Tee",
    category: "t-shirts",
    description:
      "Washed violet tee with a soft nebula cloud print and relaxed shoulders.",
    image: "/showcase/tshirt-03.jpg",
    fabric: "Cotton Jersey",
    print: "Discharge print",
    placement: "Centre front",
    colorway: "Washed violet",
  },
  {
    id: "tees-studio-pocket",
    name: "Studio Pocket Tee",
    category: "t-shirts",
    description:
      "Deep violet tee with a tonal pocket print and twin-needle hems.",
    image: "/showcase/tshirt-04.jpg",
    fabric: "Cotton Jersey",
    print: "Tonal print",
    placement: "Left pocket",
    colorway: "Deep violet",
  },
  {
    id: "tees-monoline-box",
    name: "Monoline Box Tee",
    category: "t-shirts",
    description:
      "Boxy off-white tee with a framed line-art print in soft violet.",
    image: "/showcase/tshirt-05.jpg",
    fabric: "Cotton Jersey",
    print: "Screen print",
    placement: "Centre front",
    colorway: "Off white / soft violet",
  },

  // Polo shirts
  {
    id: "polo-violet-crest",
    name: "Violet Crest Polo",
    category: "polo-shirts",
    description:
      "Lavender pique polo with a small embroidered crest on the chest.",
    image: "/showcase/polo-01.jpg",
    fabric: "Cotton Pique",
    print: "Embroidery",
    placement: "Left chest",
    colorway: "Lavender violet",
  },
  {
    id: "polo-court-pique",
    name: "Court Pique Polo",
    category: "polo-shirts",
    description:
      "Charcoal pique polo with a crisp white collar and tonal placket.",
    image: "/showcase/polo-02.jpg",
    fabric: "Cotton Pique",
    print: "Tonal stitch",
    placement: "Collar and placket",
    colorway: "Matte charcoal / white",
  },
  {
    id: "polo-heritage-stitch",
    name: "Heritage Stitch Polo",
    category: "polo-shirts",
    description:
      "Soft violet polo finished with contrast stitching along the shoulder seam.",
    image: "/showcase/polo-03.jpg",
    fabric: "Cotton Pique",
    print: "Contrast stitch",
    placement: "Shoulder seam",
    colorway: "Soft violet",
  },
  {
    id: "polo-matte-stripe",
    name: "Matte Stripe Polo",
    category: "polo-shirts",
    description:
      "Deep violet polo with a quiet matte stripe across the chest.",
    image: "/showcase/polo-04.jpg",
    fabric: "Cotton Blend",
    print: "Yarn dye stripe",
    placement: "Chest",
    colorway: "Deep violet / charcoal",
  },
  {
    id: "polo-atelier-knit",
    name: "Atelier Knit Polo",
    category: "polo-shirts",
    description:
      "Fine-gauge knit polo in dark violet with a ribbed open collar.",
    image: "/showcase/polo-05.jpg",
    fabric: "Cotton Knit",
    print: "Knit detail",
    placement: "Collar and cuff",
    colorway: "Dark violet",
  },

  // Jackets
  {
    id: "jackets-violet-varsity",
    name: "Violet Varsity Jacket",
    category: "jackets",
    description:
      "Varsity jacket in deep violet wool with matte charcoal sleeves.",
    image: "/showcase/jacket-01.jpg",
    fabric: "Wool Blend",
    print: "Chenille patch",
    placement: "Left chest",
    colorway: "Deep violet / charcoal",
  },
  {
    id: "jackets-nebula-coach",
    name: "Nebula Coach Jacket",
    category: "jackets",
    description:
      "Coach jacket in matte black with a soft nebula print across the back.",
    image: "/showcase/jacket-02.jpg",
    fabric: "Nylon Shell",
    print: "Digital print",
    placement: "Full back",
    colorway: "Matte black / violet",
  },
  {
    id: "jackets-orbit-bomber",
    name: "Orbit Bomber Jacket",
    category: "jackets",
    description:
      "Bomber jacket in deep violet with an orbit ring print and ribbed hem.",
    image: "/showcase/jacket-03.jpg",
    fabric: "Polyester Twill",
    print: "Screen print",
    placement: "Chest",
    colorway: "Deep violet",
  },
  {
    id: "jackets-summit-tech",
    name: "Summit Tech Jacket",
    category: "jackets",
    description:
      "Technical shell jacket in charcoal with a tonal violet shoulder print.",
    image: "/showcase/jacket-04.jpg",
    fabric: "Ripstop Nylon",
    print: "Tonal print",
    placement: "Shoulder",
    colorway: "Charcoal / violet",
  },
  {
    id: "jackets-dusk-denim",
    name: "Dusk Denim Jacket",
    category: "jackets",
    description:
      "Denim jacket in a dusk violet wash with a small back logo print.",
    image: "/showcase/jacket-05.jpg",
    fabric: "Cotton Denim",
    print: "Back print",
    placement: "Upper back",
    colorway: "Dusk violet",
  },
];

export function getShowcaseCategories(): ShowcaseCategory[] {
  return SHOWCASE_CATEGORIES.map((category) => ({
    ...category,
    items: items.filter((item) => item.category === category.id),
  }));
}
