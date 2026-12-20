import { BrowserRouter, Route, Routes } from 'react-router'
import Layout from './components/Layout'
import ChainDetail from './pages/ChainDetail'
import Chains from './pages/Chains'
import Deals from './pages/Deals'
import Index from './pages/Index'
import Overview from './pages/Overview'
import Pipeline from './pages/Pipeline'
import Product from './pages/Product'
import Search from './pages/Search'
import StoreDetail from './pages/StoreDetail'
import Stores from './pages/Stores'

export default function App() {
  return (
    <BrowserRouter>
      <Layout>
        <Routes>
          <Route path="/" element={<Overview />} />
          <Route path="/search" element={<Search />} />
          <Route path="/products/:barcode" element={<Product />} />
          <Route path="/index" element={<Index />} />
          <Route path="/deals" element={<Deals />} />
          <Route path="/chains" element={<Chains />} />
          <Route path="/chains/:brand" element={<ChainDetail />} />
          <Route path="/stores" element={<Stores />} />
          <Route path="/stores/:storeId" element={<StoreDetail />} />
          <Route path="/pipeline" element={<Pipeline />} />
          <Route path="*" element={<p className="notice">Page not found. <a href="/">Back to overview</a></p>} />
        </Routes>
      </Layout>
    </BrowserRouter>
  )
}
