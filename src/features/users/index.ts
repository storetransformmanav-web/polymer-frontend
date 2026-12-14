// Public surface of the `users` feature. Other code should only
// import from this file, never reach into `users/pages/...` directly.
export { UsersPage } from './pages/UsersPage.tsx'
export { useManagerOptions } from './hooks/useManagerOptions.ts'
export { AddUserPanel } from './components/AddUserPanel.tsx'
export { UserDeleteDialog, type UserToDelete } from './components/UserDeleteDialog.tsx'
export { userName } from './utils/format.ts'
