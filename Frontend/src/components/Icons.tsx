interface IconProps {
  size?: number
  className?: string
}

function base(size = 18, className?: string) {
  return {
    width: size,
    height: size,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 1.9,
    strokeLinecap: 'round' as const,
    strokeLinejoin: 'round' as const,
    className,
    'aria-hidden': true,
  }
}

export function IconHome({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m3 10.5 9-7.5 9 7.5" />
      <path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </svg>
  )
}

export function IconClipboard({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="5" y="4" width="14" height="17" rx="2" />
      <path d="M9 4.5V4a1.5 1.5 0 0 1 1.5-1.5h3A1.5 1.5 0 0 1 15 4v.5" />
      <path d="M9 10h6M9 14h6M9 18h3.5" />
    </svg>
  )
}

export function IconCheckSquare({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M9 11.5 11.5 14 16 9" />
      <rect x="4" y="4" width="16" height="16" rx="3" />
    </svg>
  )
}

export function IconWallet({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3" y="6" width="18" height="13" rx="2.5" />
      <path d="M3 10h18" />
      <circle cx="16.5" cy="14.5" r="1.2" fill="currentColor" stroke="none" />
    </svg>
  )
}

export function IconGift({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="4" y="9" width="16" height="11" rx="1.5" />
      <path d="M3 9h18v3H3zM12 9v11" />
      <path d="M12 9c-1.5-1.5-2.4-3.4-1.3-4.7C11.7 3.2 13.3 3.6 12 9Zm0 0c1.5-1.5 2.4-3.4 1.3-4.7C12.3 3.2 10.7 3.6 12 9Z" />
    </svg>
  )
}

export function IconPlus({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 5v14M5 12h14" />
    </svg>
  )
}

export function IconX({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m6 6 12 12M18 6 6 18" />
    </svg>
  )
}

export function IconCheck({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m5 13 4.5 4.5L19 7" />
    </svg>
  )
}

export function IconTrash({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 7h16M10 11v6M14 11v6" />
      <path d="M6 7l1 13a1.5 1.5 0 0 0 1.5 1.4h7A1.5 1.5 0 0 0 17 20l1-13" />
      <path d="M9 7V5.5A1.5 1.5 0 0 1 10.5 4h3A1.5 1.5 0 0 1 15 5.5V7" />
    </svg>
  )
}

export function IconLogout({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M14 4h4a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-4" />
      <path d="M10 8l-4 4 4 4M6 12h9" />
    </svg>
  )
}

export function IconMenu({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M4 7h16M4 12h16M4 17h16" />
    </svg>
  )
}

export function IconCalendar({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="3.5" y="5" width="17" height="16" rx="2.5" />
      <path d="M3.5 10h17M8 3v4M16 3v4" />
    </svg>
  )
}

export function IconClock({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 7.5V12l3 2" />
    </svg>
  )
}

export function IconUser({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="8.5" r="3.8" />
      <path d="M4.5 20c1.4-3.4 4.1-5 7.5-5s6.1 1.6 7.5 5" />
    </svg>
  )
}

export function IconInfo({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M12 11v5M12 8h.01" />
    </svg>
  )
}

export function IconAlert({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M10.3 4.2 2.9 17.4A2 2 0 0 0 4.6 20.4h14.8a2 2 0 0 0 1.7-3L13.7 4.2a2 2 0 0 0-3.4 0Z" />
      <path d="M12 9.5V13.5M12 17h.01" />
    </svg>
  )
}

export function IconSend({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M21 4 3 10.5l7 2.5 2.5 7L21 4Z" />
      <path d="m10 13.5 11-9.5" />
    </svg>
  )
}

export function IconChevronLeft({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m14.5 6-5.5 6 5.5 6" />
    </svg>
  )
}

export function IconChevronRight({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="m9.5 6 5.5 6-5.5 6" />
    </svg>
  )
}

export function IconSparkles({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3.5 13.6 8 18 9.6 13.6 11.2 12 15.7 10.4 11.2 6 9.6l4.4-1.6L12 3.5Z" />
      <path d="M18.5 15.5l.8 2.2 2.2.8-2.2.8-.8 2.2-.8-2.2-2.2-.8 2.2-.8.8-2.2Z" />
    </svg>
  )
}

export function IconUsers({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="9" cy="8.5" r="3.2" />
      <path d="M3 19.5c1.1-2.8 3.2-4.2 6-4.2s4.9 1.4 6 4.2" />
      <circle cx="16.8" cy="9.2" r="2.5" />
      <path d="M17.2 15.6c1.9.4 3.2 1.6 3.8 3.9" />
    </svg>
  )
}

export function IconBuilding({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <rect x="4" y="3.5" width="16" height="17" rx="2" />
      <path d="M9 20.5v-4h6v4M8.5 8h1.5M14 8h1.5M8.5 12h1.5M14 12h1.5" />
    </svg>
  )
}

export function IconShield({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M12 3.5 5 6.5v5.3c0 4.5 3 7.9 7 8.9 4-1 7-4.4 7-8.9V6.5l-7-3Z" />
      <path d="m9.5 12.2 1.8 1.8 3.5-3.8" />
    </svg>
  )
}

export function IconSearch({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4 4" />
    </svg>
  )
}

export function IconEye({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M2.5 12s3.5-6 9.5-6 9.5 6 9.5 6-3.5 6-9.5 6-9.5-6-9.5-6Z" />
      <circle cx="12" cy="12" r="2.7" />
    </svg>
  )
}

export function IconEyeOff({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M3 3l18 18" />
      <path d="M10.6 6.2A9.7 9.7 0 0 1 12 6c6 0 9.5 6 9.5 6a16.4 16.4 0 0 1-3.2 4M6.6 6.6C4 8.3 2.5 12 2.5 12s3.5 6 9.5 6c1.5 0 2.9-.3 4.1-.9" />
      <path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" />
    </svg>
  )
}

export function IconEdit({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  )
}

export function IconArrowUpRight({ size, className }: IconProps) {
  return (
    <svg {...base(size, className)}>
      <path d="M7 17 17 7M9 7h8v8" />
    </svg>
  )
}
