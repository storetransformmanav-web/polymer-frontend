import { SalesChart } from '../../../components/ui/SalesChart.tsx'
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { InAppBar } from '../../../components/ui/AppBarSlot.tsx'
import { ExportButton, ExportStatus } from '../../../components/ui/ExportControls.tsx'
import { HeaderRefresh } from '../../../components/ui/HeaderRefresh.tsx'
import { useCsvExport } from '../../../hooks/useCsvExport.ts'
import { api } from '../../../lib/api/endpoints.ts'
import { ProductOrdersView, type ProductOrdersTarget } from '../../orders/index.ts'
import { ProductDetailsView } from '../../products/index.ts'
import { CARD } from '../components/AnalyticsCard.tsx'
import { AnalyticsKpis } from '../components/AnalyticsKpis.tsx'
import { AnalyticsToolbar } from '../components/AnalyticsToolbar.tsx'
import { ExportReportDialog } from '../components/ExportReportDialog.tsx'
import { ProductHealth } from '../components/ProductHealth.tsx'
import { SalesLists } from '../components/SalesLists.tsx'
import { useSalesOverview } from '../hooks/useSalesOverview.ts'
import { salesExportJob } from '../utils/salesExport.ts'

function Skeleton() {
  const block = `${CARD} bg-surface animate-pulse`
  return (
    <div role="status" aria-label="Loading analytics" className="flex flex-col gap-4">
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_17rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
        <div className={`${block} h-72`} />
        <div className={`${block} h-72`} />
      </div>
      <div className={`${block} h-64`} />
    </div>
  )
}

/** Analytics → product performance: how the products sold in a period (`/analytics`). */
export function AnalyticsPage() {
  const {
    range,
    setRange,
    problem,
    params,
    overview,
    isFetching,
    isShowingPrevious,
    error,
    retry,
  } = useSalesOverview()
  // A product's orders (from an order count) or its details (from its name): shown here in place of
  // the dashboard, which stays mounted behind it with its period and the list it was on.
  const [orders, setOrders] = useState<ProductOrdersTarget | null>(null)
  // The opened product and its tab are in the address, so a page refresh stays on them.
  const [address, setAddress] = useSearchParams()
  const productId = address.get('product')
  const showProduct = (id: string) => setAddress({ product: id })
  const inPlace = Boolean(orders || productId)
  const [askExport, setAskExport] = useState(false)
  const csv = useCsvExport()

  return (
    <div className="relative flex flex-col gap-3 lg:min-h-0 lg:flex-1 lg:overflow-y-auto lg:*:shrink-0">
      <h1 className="sr-only">Analytics: product performance</h1>
      <HeaderRefresh visible={!inPlace} refreshing={isFetching} onRefresh={retry} />
      {/* Export sits in the top bar, as on the Products page. */}
      {!inPlace && (
        <InAppBar>
          <div className="max-w-[16rem] min-w-0">
            <ExportStatus
              state={csv.state}
              onCancel={csv.cancel}
              onDismiss={csv.dismiss}
            />
          </div>
          <ExportButton
            opensDialog={false}
            disabled={!overview || isShowingPrevious || csv.state.status === 'running'}
            onClick={() => setAskExport(true)}
          />
        </InAppBar>
      )}
      {askExport && overview && !inPlace && (
        <ExportReportDialog
          onCancel={() => setAskExport(false)}
          onConfirm={() => {
            setAskExport(false)
            void csv.start(salesExportJob(api.products.salesExport, params))
          }}
        />
      )}

      {productId && (
        // A plain block that scrolls, as on the Products page. As a flex column it squeezed the
        // product's card to the window's height, and the card cut off the rest.
        <div className="relative lg:min-h-0 lg:flex-1 lg:overflow-y-auto">
          <ProductDetailsView
            key={productId}
            id={productId}
            onBack={() => setAddress({})}
            initialTab={address.get('tab')}
            onTabChange={(tab) =>
              setAddress({ product: productId, tab }, { replace: true })
            }
            backLabel="Back to analytics"
          />
        </div>
      )}

      {orders && !productId && (
        <ProductOrdersView
          target={orders}
          onBack={() => setOrders(null)}
          backLabel="Back to analytics"
        />
      )}

      <div className={inPlace ? 'hidden' : 'contents'}>
        <AnalyticsKpis overview={overview} />
        <AnalyticsToolbar range={range} period={overview?.period} onChange={setRange} />

        {problem && (
          <p role="alert" className="text-danger m-0 text-[0.85rem]">
            {problem}
          </p>
        )}

        {error && (
          <div
            role="alert"
            className={`${CARD} flex flex-wrap items-center justify-between gap-3 px-4 py-3`}
          >
            <span className="text-danger text-[0.85rem]">{error}</span>
            <button
              type="button"
              onClick={retry}
              className="border-border text-text hover:border-accent hover:text-accent cursor-pointer rounded-lg border bg-transparent px-3 py-1.5 text-[0.82rem] font-semibold"
            >
              Try again
            </button>
          </div>
        )}

        {overview ? (
          <div
            aria-busy={isShowingPrevious}
            className={`flex flex-col gap-3 transition-opacity ${
              isShowingPrevious ? 'opacity-60' : ''
            }`}
          >
            {/* Side by side from 1024px (a laptop: 1197 × 836), so the lists start on the first screen. */}
            <div className="grid gap-3 lg:h-[19rem] lg:grid-cols-[minmax(0,1fr)_17rem] xl:h-[21rem] xl:grid-cols-[minmax(0,1fr)_21rem]">
              <SalesChart overview={overview} />
              <ProductHealth overview={overview} />
            </div>
            {/* A new period or store starts the lists short again. */}
            <SalesLists
              key={JSON.stringify(params)}
              overview={overview}
              params={params}
              onShowOrders={setOrders}
              onShowProduct={showProduct}
            />
          </div>
        ) : (
          !error && !problem && <Skeleton />
        )}
      </div>
    </div>
  )
}
