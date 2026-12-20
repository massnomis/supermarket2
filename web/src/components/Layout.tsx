import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'

const sections: { title: string; links: { to: string; label: string }[] }[] = [
  {
    title: 'Prices',
    links: [
      { to: '/', label: 'Overview' },
      { to: '/search', label: 'Compare prices' },
      { to: '/index', label: 'Staples index' },
      { to: '/deals', label: 'Deals' },
      { to: '/history', label: 'Price history' },
    ],
  },
  { title: 'Produce & meat', links: [{ to: '/season', label: 'In season' }, { to: '/exotic', label: 'Exotic fruit' }, { to: '/wholesale', label: 'Wholesale' }, { to: '/meat', label: 'Meat & cheese' }] },
  {
    title: 'Shop & stores',
    links: [
      { to: '/chains', label: 'Chains' },
      { to: '/who-sells-what', label: 'Who sells what' },
      { to: '/basket', label: 'Basket' },
      { to: '/stores', label: 'Store finder' },
    ],
  },
  { title: 'Data', links: [{ to: '/pipeline', label: 'Data pipeline' }] },
]

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Supermarket2 home">
          <span aria-hidden="true">🛒</span> Supermarket<span className="brand-2">2</span>
        </Link>
      </header>
      <nav className="sidebar" aria-label="Main">
        {sections.map((s) => (
          <div key={s.title} className="nav-group">
            <p className="nav-title">{s.title}</p>
            {s.links.map((l) => (
              <NavLink key={l.to} to={l.to} end={l.to === '/'}>
                {l.label}
              </NavLink>
            ))}
          </div>
        ))}
      </nav>
      <main id="main">{children}</main>
      <footer className="footer">
        Prices and stores from the chains' own published files, via the Open Israeli Supermarkets API.
      </footer>
    </div>
  )
}
