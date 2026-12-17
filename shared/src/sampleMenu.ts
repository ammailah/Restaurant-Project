// Sample menu for "Salty's" — prices in paisa (cents). Single source used by
// the API seed and by the web fallback board, so the two can never drift apart.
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
    category: 'Burgers',
    items: [
      {
        name: 'Zinger Burger',
        description: 'Crispy fried chicken fillet, iceberg lettuce, creamy mayo, soft toasted bun.',
        priceCents: 45000,
        image: 'zinger.jpg',
        groups: { 'Spice level': { options: [['Mild', 0], ['Medium', 0], ['Hot', 0]] } },
      },
      {
        name: "Salty's Smash Burger",
        description: 'Two smashed beef patties, melted cheese, house sauce, pickles.',
        priceCents: 69000,
        image: 'burger.jpg',
        groups: {
          'Add-ons': {
            options: [
              ['Extra cheese', 10000],
              ['Jalapeños', 5000],
              ['Extra sauce', 0],
            ],
          },
        },
      },
      {
        name: 'Grilled Chicken Burger',
        description: 'Flame-grilled chicken fillet, garlic mayo, lettuce, tomato.',
        priceCents: 52000,
        image: 'grill-burger.jpg',
      },
      {
        name: 'Cheese Blast Burger',
        description: 'Crispy chicken, molten cheese sauce, jalapeños.',
        priceCents: 59000,
        image: 'cheese-blast.jpg',
      },
    ],
  },
  {
    category: 'Chicken',
    items: [
      {
        name: 'Chicken Broast',
        description: 'Golden crispy broast, secret spice, pickles on the side.',
        priceCents: 55000,
        image: 'broast.jpg',
        groups: {
          Size: {
            options: [
              ['3 pcs', 0],
              ['5 pcs', 30000],
              ['8 pcs', 65000],
            ],
          },
        },
      },
      {
        name: 'Hot Wings',
        description: 'Eight wings tossed in our fiery house glaze.',
        priceCents: 48000,
        image: 'wings.jpg',
        groups: {
          'Spice level': {
            options: [
              ['Mild', 0],
              ['Hot', 0],
              ['Extra hot', 0],
            ],
          },
        },
      },
      {
        name: 'Chicken Tenders',
        description: 'Four crispy tenders with honey mustard.',
        priceCents: 42000,
        image: 'tenders.jpg',
      },
    ],
  },
  {
    category: 'Fries & Sides',
    items: [
      {
        name: 'Loaded Cheese Fries',
        description: 'Fries, molten cheese sauce, jalapeños, crispy onions.',
        priceCents: 39000,
        image: 'loaded-fries.jpg',
      },
      {
        name: 'Salted Fries',
        description: 'Crispy, golden, flaky salt.',
        priceCents: 22000,
        image: 'fries.jpg',
        groups: {
          Size: {
            options: [
              ['Regular', 0],
              ['Large', 10000],
            ],
          },
        },
      },
    ],
  },
  {
    category: 'Shakes & Drinks',
    items: [
      {
        name: 'Thick Shake',
        description: 'Thick, cold, spoon-standing.',
        priceCents: 35000,
        image: 'shake.jpg',
        groups: {
          Flavor: {
            options: [
              ['Chocolate', 0],
              ['Vanilla', 0],
              ['Strawberry', 0],
            ],
          },
        },
      },
      {
        name: 'Fresh Lemonade',
        description: 'Freshly squeezed, ice cold.',
        priceCents: 18000,
        image: 'lemonade.jpg',
      },
      {
        name: 'Soft Drink',
        description: 'Chilled can, 345ml.',
        priceCents: 12000,
        image: 'cola.jpg',
      },
    ],
  },
]
