import type { UserItem } from '../../../lib/api/endpoints.ts'
import { useShops } from '../../../hooks/useShops.ts'
import { useCreateUser } from '../hooks/useCreateUser.ts'
import { useRoles } from '../hooks/useRoles.ts'
import { UserCreateView } from './UserCreateView.tsx'

/**
 * The User Management page's "Add user" form with what it needs (roles, stores, the create call),
 * for another page to open — HRMS → Attendance.
 */
export function AddUserPanel({
  onBack,
  onAdded,
  onDirtyChange,
}: {
  onBack: () => void
  onAdded: (user: UserItem) => void
  onDirtyChange: (dirty: boolean) => void
}) {
  const roles = useRoles()
  const { shops } = useShops()
  const createUser = useCreateUser()

  return (
    <UserCreateView
      roles={roles.roles}
      rolesError={roles.error}
      onRetryRoles={roles.retry}
      shops={shops}
      onCreate={async (body) => onAdded(await createUser.create(body))}
      isCreating={createUser.isCreating}
      error={createUser.error}
      onClearError={createUser.clearError}
      onBack={onBack}
      onDirtyChange={onDirtyChange}
    />
  )
}
