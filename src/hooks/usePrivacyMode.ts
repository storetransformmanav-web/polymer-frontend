import { useAppDispatch, useAppSelector } from '../app/store/hooks.ts'
import { privacyModeSet } from '../app/store/uiSlice.ts'

/** Privacy mode: pay and personal details stay masked until each one is revealed. */
export function usePrivacyMode() {
  const privacyMode = useAppSelector((state) => state.ui.privacyMode)
  const dispatch = useAppDispatch()

  return {
    privacyMode,
    togglePrivacyMode: () => dispatch(privacyModeSet(!privacyMode)),
  }
}
