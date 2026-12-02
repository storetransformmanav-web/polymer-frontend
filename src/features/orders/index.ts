// Public surface of the `orders` feature. Other code should only
// import from this file, never reach into `orders/pages/...` directly.
export { OrdersPage } from './pages/OrdersPage.tsx'
export { SyncOrdersButton } from './components/SyncOrdersButton.tsx'
export { OrderDetailsView } from './components/OrderDetailsView.tsx'
export {
  ProductOrdersView,
  type ProductOrdersTarget,
} from './components/ProductOrdersView.tsx'
