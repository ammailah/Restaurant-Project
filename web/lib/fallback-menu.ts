import type { MenuCategory, MenuOptionGroup } from '@saltline/shared'
import { SAMPLE_MENU } from '@saltline/shared'

const slug = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')

// The live board comes from the API. This renders the same seeded sample menu
// straight from the bundle so the site still works before the kitchen server is
// connected (or during an outage) — API data always wins when reachable.
export const FALLBACK_MENU: MenuCategory[] = SAMPLE_MENU.map((cat) => ({
  id: `fb-${slug(cat.category)}`,
  name: cat.category,
  items: cat.items.map((item) => {
    const optionGroups: MenuOptionGroup[] = Object.entries(item.groups ?? {}).map(
      ([groupName, def]) => {
        const gid = `fb-${slug(groupName)}`
        return {
          id: gid,
          name: groupName,
          selectType: groupName === 'Add-ons' ? ('MULTIPLE' as const) : ('SINGLE' as const),
          minSelect: 0,
          maxSelect: groupName === 'Add-ons' ? 3 : 1,
          options: def.options.map(([name, priceDeltaCents]) => ({
            id: `${gid}-${slug(name)}`,
            name,
            priceDeltaCents,
            isSoldOut: false,
          })),
        }
      },
    )
    return {
      id: `fb-${slug(item.name)}`,
      name: item.name,
      description: item.description,
      priceCents: item.priceCents,
      imagePath: item.image ? `/menu/${item.image}` : null,
      isSoldOut: false,
      optionGroups,
    }
  }),
}))
