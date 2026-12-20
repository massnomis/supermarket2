import type { ReactNode } from 'react'
import { Link, NavLink } from 'react-router'

export default function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="shell">
      <header className="topbar">
        <Link to="/" className="brand" aria-label="Supermarket2 home">
          <span aria-hidden="true">🛒</span> Supermarket<span className="brand-2">2</span>
        </Link>
        <nav aria-label="Main">
          <NavLink to="/">Overview</NavLink>
          <NavLink to="/search">Find a product</NavLink>
        </nav>
      </header>
      <main id="main">{children}</main>
      <footer className="footer">
        Prices and stores from the chains' own published files, via the Open Israeli Supermarkets
        API.
      </footer>
    </div>
  )
}
