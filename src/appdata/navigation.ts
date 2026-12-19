export interface NavLink {
  href: string;
  label: string;
}

/**
 * Primary navigation, in both the desktop bar and the mobile drawer
 * (the Shop dropdown is separate).
 *
 * "Shop All" rather than "Products": the label has to say what pressing it
 * does, and every other entry in the drawer is already a product category.
 *
 * Contact is not here. It is a page people look for once, after they have a
 * problem, and it is in the footer and in the size guide — a top-level slot
 * is better spent on something a shopper uses before they buy.
 */
export const PRIMARY_LINKS: NavLink[] = [
  { href: '/', label: 'Home' },
  { href: '/shop', label: 'Shop All' },
];
