import { useAppSelector } from '../app/store/hooks.ts'
import { useShops } from './useShops.ts'

/**
 * True once the starting store is known (or the store list could not be read). A page that follows
 * the top-bar dropdown waits for this before reading its list: otherwise it asks once for "All
 * shops" and again, a moment later, for the default store.
 */
export function useShopSettled(): boolean {
  useShops()
  return useAppSelector(
    (state) => state.shop.defaultApplied || state.shop.status === 'error',
  )
}
