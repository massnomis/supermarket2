import { BrowserRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import Overview from './pages/Overview'
import Product from './pages/Product'
import Search from './pages/Search'

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/search" element={<Search />} />
          <Route path="/products/:barcode" element={<Product />} />
          <Route path="*" element={<p className="notice">Page not found. <a href="/">Back to overview</a></p>} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}
