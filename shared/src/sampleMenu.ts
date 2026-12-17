// Sample menu for "The Salt Line" — prices in cents. Single source used by the
// API seed and by the web fallback board, so the two can never drift apart.
// `image` is a bare filename: the API seeds it from api/seed-images/, the web
// serves the same file from /menu/<filename>.

export const SAMPLE_MENU: {
  category: string
  items: {
    name: string
    description: string
    priceCents: number
    image?: string
    groups?: Record<string, { options: [string, number][] }>
  }[]
}[] = [
  {
    category: 'To Start',
    items: [
      {
        name: 'Garlic Butter Prawns',
        description: 'Six shell-on prawns, sizzling garlic butter, grilled sourdough.',
        priceCents: 890,
        image: 'prawns.jpg',
      },
      {
        name: 'Chowder & Sourdough',
        description: 'Creamy market-fish chowder, smoked paprika oil, torn sourdough.',
        priceCents: 750,
        image: 'chowder.jpg',
      },
      {
        name: 'Calamari Fritti',
        description: 'Lightly floured squid, lemon aioli, sea salt.',
        priceCents: 820,
        image: 'calamari.jpg',
        groups: { 'Spice level': { options: [['Mild', 0], ['Medium', 0], ['Hot', 0]] } },
      },
    ],
  },
  {
    category: 'From the Sea',
    items: [
      {
        name: 'Grilled Sea Bass',
        description: 'Whole fillet over coals, herb butter, charred lemon.',
        priceCents: 1850,
        image: 'sea-bass.jpg',
        groups: { Size: { options: [['Regular', 0], ['Large', 500]] } },
      },
      {
        name: 'Fish & Chips',
        description: 'Beer-battered catch of the day, triple-cooked chips, mushy peas.',
        priceCents: 1390,
        image: 'fish-chips.jpg',
        groups: { Size: { options: [['Regular', 0], ['Large', 400]] } },
      },
      {
        name: 'Prawn Moqueca',
        description: 'Coconut-tomato stew, peppers, steamed rice.',
        priceCents: 1590,
        image: 'moqueca.jpg',
        groups: { 'Spice level': { options: [['Mild', 0], ['Medium', 0], ['Hot', 0]] } },
      },
    ],
  },
  {
    category: 'From the Grill',
    items: [
      {
        name: 'Herb Chicken',
        description: 'Marinated half chicken, salsa verde, grilled lemon.',
        priceCents: 1490,
        image: 'chicken.jpg',
        groups: { 'Spice level': { options: [['Mild', 0], ['Medium', 0], ['Hot', 0]] } },
      },
      {
        name: 'Coral Burger',
        description: 'Smashed patty, coastal sauce, pickles, soft bun.',
        priceCents: 1350,
        image: 'burger.jpg',
        groups: {
          Size: { options: [['Regular', 0], ['Double', 450]] },
          'Add-ons': { options: [['Cheddar', 150], ['Crispy onions', 100], ['Extra sauce', 0]] },
        },
      },
    ],
  },
  {
    category: 'Sides',
    items: [
      {
        name: 'Sea Salt Fries',
        description: 'Triple-cooked, flaky salt.',
        priceCents: 450,
        image: 'fries.jpg',
      },
      {
        name: 'Charred Corn',
        description: 'Lime butter, smoked chilli flakes.',
        priceCents: 390,
        image: 'corn.jpg',
      },
      {
        name: 'Leaf Salad',
        description: 'Soft herbs, lemon dressing.',
        priceCents: 420,
        image: 'salad.jpg',
      },
    ],
  },
  {
    category: 'Sweet',
    items: [
      {
        name: 'Key Lime Tart',
        description: 'Sharp lime curd, torched meringue.',
        priceCents: 590,
        image: 'tart.jpg',
      },
      {
        name: 'Coconut Panna Cotta',
        description: 'Toasted coconut, mango.',
        priceCents: 560,
        image: 'panna-cotta.jpg',
      },
    ],
  },
  {
    category: 'Drinks',
    items: [
      {
        name: 'Ginger Lime Cooler',
        description: 'Fresh ginger, lime, soda.',
        priceCents: 390,
        image: 'drink.jpg',
      },
      {
        name: 'Iced Hibiscus Tea',
        description: 'Brewed hibiscus, orange blossom.',
        priceCents: 350,
        image: 'hibiscus.jpg',
      },
      {
        name: 'Sparkling Water',
        description: 'Chilled, 330ml.',
        priceCents: 250,
        image: 'sparkling.jpg',
      },
    ],
  },
]
