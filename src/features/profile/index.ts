// Public surface of the `profile` feature. Other code should only
// import from this file, never reach into `profile/pages/...` directly.
export { ProfilePage } from './pages/ProfilePage.tsx'
export { RequiredPinScreen } from './components/RequiredPinScreen.tsx'
export { SecurityPinDialog } from './components/SecurityPinDialog.tsx'
export { RevealedPin, type ViewedPin } from './components/RevealedPin.tsx'
export { useSecurityPin } from './hooks/useSecurityPin.ts'
