export type EditorialImage = {
  name: string;
  alt: string;
  width: number;
  height: number;
};

export type EditorialItem = {
  title: string;
  description: string;
  image: EditorialImage;
  href: string;
};

const photographyImage = (name: string, alt: string): EditorialImage => ({
  name, alt, width: 768, height: 512,
});



/** Phase 01 editorial fixtures. Replace with approved published content before launch. */
export const homeFixtures = {
  services: [
    {
      title: "Weddings & celebrations",
      description: "The big moments and everything in between.",
      image: photographyImage("wedding", "A seated couple beneath garlands at a sunlit wedding ceremony"),
      href: "/photography/weddings",
    },
    {
      title: "Couples & family",
      description: "Unhurried sessions for the people closest to you.",
      image: photographyImage("family", "A family with a young child walking together in a meadow"),
      href: "/photography/family",
    },
    {
      title: "Portraits & studio",
      description: "Considered portraits, with room to be yourself.",
      image: photographyImage("portrait", "A woman in a cream outfit in a softly lit portrait studio"),
      href: "/photography/portraits",
    },
  ],
  studio: {
    name: "studio",
    alt: "Photo prints and textured paper beside a linen wedding album on a dark studio table",
    width: 1536,
    height: 1024,
  },
  portfolio: [
    { title: "Together in the city", image: photographyImage("couple", "A couple sharing a quiet moment on a shaded veranda") },
    { title: "A little more time", image: photographyImage("family", "Parents and child playing in a sunlit meadow") },
    { title: "In the studio", image: photographyImage("portrait", "A softly lit editorial studio portrait") },
  ],
  testimonials: [] as ReadonlyArray<{ quote: string; attribution: string }>,
  offers: [] as ReadonlyArray<{ title: string; description: string; href: string }>,
};

export type HomeContent = typeof homeFixtures;
