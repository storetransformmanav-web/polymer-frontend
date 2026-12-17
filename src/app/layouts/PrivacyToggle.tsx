import { EyeIcon, EyeOffIcon } from '../../components/ui/icons.tsx'
import { usePrivacyMode } from '../../hooks/usePrivacyMode.ts'

/** Top-bar switch for privacy mode (pay and personal details masked until revealed). */
export function PrivacyToggle() {
  const { privacyMode, togglePrivacyMode } = usePrivacyMode()
  const Icon = privacyMode ? EyeOffIcon : EyeIcon
  const hint = privacyMode
    ? 'Privacy mode is on: pay and personal details are masked'
    : 'Mask pay and personal details'

  return (
    <button
      type="button"
      onClick={togglePrivacyMode}
      aria-pressed={privacyMode}
      aria-label="Privacy mode"
      title={hint}
      className={`inline-flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full border transition-colors ${
        privacyMode
          ? 'border-accent bg-accent-tint text-accent'
          : 'border-border bg-surface text-text-muted hover:border-accent'
      }`}
    >
      <Icon width={17} height={17} />
    </button>
  )
}
