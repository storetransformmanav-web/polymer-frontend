import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { PopoverButton } from '../../../components/ui/PopoverButton.tsx'
import { SearchIcon, UsersIcon, XIcon } from '../../../components/ui/icons.tsx'
import { useDebouncedField } from '../../../hooks/useDebouncedField.ts'
import { api, type UserItem } from '../../../lib/api/endpoints.ts'
import { MAX_MEMBERS, type ChosenMember } from '../hooks/useMonthlyAttendance.ts'

const PAGE_SIZE = 50

const nameOf = (
  user: Pick<UserItem, 'full_name' | 'first_name' | 'last_name' | 'email'>,
) =>
  user.full_name.trim() ||
  [user.first_name, user.last_name].filter(Boolean).join(' ').trim() ||
  user.email

const ROW =
  'hover:bg-accent-tint/60 text-text flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-[0.82rem]'

/** The list inside the open dropdown: its own search box, and the people the backend finds. */
function MemberList({
  members,
  onChange,
}: {
  members: ChosenMember[]
  onChange: (members: ChosenMember[]) => void
}) {
  const [search, setSearch] = useState('')
  const [debounced, setDebounced] = useDebouncedField('', (next) => setSearch(next))
  const query = useQuery({
    // Asked only while the dropdown is open; the backend does the searching (name or email).
    queryKey: ['attendance', 'members', search],
    queryFn: () =>
      api.users.list({
        page: 1,
        page_size: PAGE_SIZE,
        ...(search.trim() ? { search: search.trim() } : {}),
      }),
    staleTime: 60_000,
  })
  const users = query.data?.items ?? []
  const total = query.data?.total ?? users.length
  const chosen = new Set(members.map((member) => member.id))
  const full = members.length >= MAX_MEMBERS

  return (
    <div className="w-72 max-w-[calc(100vw-2rem)]">
      <div className="border-border bg-surface focus-within:border-accent mb-1.5 flex h-9 items-center gap-2 rounded-lg border px-2.5">
        <SearchIcon width={15} height={15} className="text-text-muted shrink-0" />
        <input
          autoFocus
          type="search"
          aria-label="Search members"
          placeholder="Search members…"
          maxLength={80}
          value={debounced}
          onChange={(event) => setDebounced(event.target.value)}
          className="text-text placeholder:text-text-muted min-w-0 flex-1 border-none bg-transparent text-[0.82rem] outline-none [&::-webkit-search-cancel-button]:hidden"
        />
      </div>
      {members.length > 0 && (
        <button
          type="button"
          onClick={() => onChange([])}
          className={`${ROW} text-accent border-none bg-transparent font-semibold`}
        >
          Show all members ({members.length} chosen)
        </button>
      )}
      <ul aria-label="Members" className="max-h-64 overflow-y-auto">
        {query.isPending && (
          <li className="text-text-muted px-2.5 py-2 text-[0.8rem]">Loading members…</li>
        )}
        {query.isError && (
          <li role="alert" className="text-danger px-2.5 py-2 text-[0.8rem]">
            Couldn&apos;t load the members.
          </li>
        )}
        {users.map((user) => (
          <li key={user.id}>
            <label className={ROW}>
              <input
                type="checkbox"
                checked={chosen.has(user.id)}
                disabled={full && !chosen.has(user.id)}
                onChange={() =>
                  onChange(
                    chosen.has(user.id)
                      ? members.filter((member) => member.id !== user.id)
                      : [...members, { id: user.id, name: nameOf(user) }],
                  )
                }
                className="accent-accent h-4 w-4 shrink-0 cursor-pointer"
              />
              <span className="flex min-w-0 flex-col">
                <span className="truncate font-semibold">{nameOf(user)}</span>
                <span className="text-text-muted truncate text-[0.74rem]">
                  {user.email}
                </span>
              </span>
            </label>
          </li>
        ))}
        {!query.isPending && !query.isError && users.length === 0 && (
          <li className="text-text-muted px-2.5 py-2 text-[0.8rem]">No members found.</li>
        )}
      </ul>
      {full && (
        <p className="text-warning px-2.5 pt-1.5 text-[0.72rem]">
          At most {MAX_MEMBERS} members can be chosen.
        </p>
      )}
      {total > users.length && (
        <p className="text-text-muted px-2.5 pt-1.5 text-[0.72rem]">
          Showing {users.length} of {total} — type to narrow the list.
        </p>
      )}
    </div>
  )
}

/**
 * The **Member** filter: a dropdown with its own search box and the people the backend lists
 * (`GET /users?search=`, asked only while it is open). Several can be ticked; they become the
 * grid's `employees` filter. None ticked means everyone.
 */
export function MemberFilter({
  members,
  onChange,
}: {
  members: ChosenMember[]
  onChange: (members: ChosenMember[]) => void
}) {
  const label =
    members.length === 0
      ? 'Member'
      : members.length === 1
        ? members[0].name
        : `${members.length} members`

  return (
    <div className="flex items-center gap-2 [&>div]:min-w-0 [&>div]:flex-1 [&>div>button]:h-8 [&>div>button]:w-full [&>div>button]:overflow-hidden [&>div>button]:text-[0.76rem] [&>div>button]:whitespace-nowrap [&>div>button>svg]:shrink-0 [&>div>button>svg:last-child]:ml-auto">
      <PopoverButton label={label} icon={UsersIcon}>
        {() => <MemberList members={members} onChange={onChange} />}
      </PopoverButton>
      {members.length > 0 && (
        <button
          type="button"
          aria-label="Clear members"
          onClick={() => onChange([])}
          className="text-text-muted hover:text-danger cursor-pointer border-none bg-transparent p-0.5"
        >
          <XIcon width={14} height={14} />
        </button>
      )}
    </div>
  )
}
