import type { ReactNode } from 'react'

export type NavIconName =
  | 'dashboard'
  | 'building'
  | 'check'
  | 'layers'
  | 'home'
  | 'calendar'
  | 'clipboard'
  | 'users'
  | 'plus'
  | 'list'
  | 'store'
  | 'steps'
  | 'groups'
  | 'book'
  | 'send'
  | 'package'
  | 'logout'
  | 'chevron'
  | 'search'

type Props = {
  name: NavIconName
}

export function NavIcon({ name }: Props) {
  return (
    <svg className="nav-icon" viewBox="0 0 24 24" fill="none" aria-hidden="true">
      {paths[name]}
    </svg>
  )
}

const paths: Record<NavIconName, ReactNode> = {
  dashboard: (
    <>
      <rect x="3.5" y="3.5" width="7" height="8" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="13.5" y="3.5" width="7" height="5" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="13.5" y="11.5" width="7" height="9" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
      <rect x="3.5" y="14.5" width="7" height="6" rx="1.5" stroke="currentColor" strokeWidth="1.75" />
    </>
  ),
  building: (
    <>
      <path d="M4 21V6.5A1.5 1.5 0 0 1 5.5 5h7A1.5 1.5 0 0 1 14 6.5V21" stroke="currentColor" strokeWidth="1.75" />
      <path d="M14 10h4.5A1.5 1.5 0 0 1 20 11.5V21" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3 21h18" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M7.5 9h2M7.5 13h2M7.5 17h2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  check: (
    <>
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.75" />
      <path d="m8.2 12.2 2.4 2.4 5-5.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  layers: (
    <>
      <path d="m12 3.5 8.5 4.5L12 12.5 3.5 8 12 3.5Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="m3.5 12 8.5 4.5L20.5 12" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="m3.5 16 8.5 4.5 8.5-4.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  home: (
    <>
      <path d="m4 11 8-7 8 7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M6.5 9.8V20h11V9.8" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </>
  ),
  calendar: (
    <>
      <rect x="3.5" y="5" width="17" height="15.5" rx="2" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3.5 10h17M8 3.5V7M16 3.5V7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  clipboard: (
    <>
      <rect x="6" y="4.5" width="12" height="16" rx="2" stroke="currentColor" strokeWidth="1.75" />
      <path d="M9 4.2h6V6.5a1 1 0 0 1-1 1h-4a1 1 0 0 1-1-1V4.2Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="m9 13.2 2 2 4-4.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  users: (
    <>
      <circle cx="9" cy="8" r="2.75" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3.8 18.5c.5-2.7 2.6-4.3 5.2-4.3s4.7 1.6 5.2 4.3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="16.8" cy="9" r="2.15" stroke="currentColor" strokeWidth="1.75" />
      <path d="M15.6 14.4c1.7.35 3 1.5 3.6 3.6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  plus: (
    <>
      <circle cx="12" cy="12" r="8.25" stroke="currentColor" strokeWidth="1.75" />
      <path d="M12 8.5v7M8.5 12h7" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  list: (
    <>
      <path d="M9 7h11M9 12h11M9 17h11" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <circle cx="5" cy="7" r="1" fill="currentColor" />
      <circle cx="5" cy="12" r="1" fill="currentColor" />
      <circle cx="5" cy="17" r="1" fill="currentColor" />
    </>
  ),
  store: (
    <>
      <path d="M4 10h16l-1.2 9.2a1 1 0 0 1-1 .8H6.2a1 1 0 0 1-1-.8L4 10Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M3.5 10 5.2 5.2A1 1 0 0 1 6.15 4.5h11.7a1 1 0 0 1 .95.7L20.5 10" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M9 14.5V20M15 14.5V20" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  steps: (
    <>
      <circle cx="6" cy="6.5" r="2.1" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="17.5" cy="12" r="2.1" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="8" cy="18" r="2.1" stroke="currentColor" strokeWidth="1.75" />
      <path d="M8.1 6.5h5.2a3.2 3.2 0 0 1 3.2 3.2v.2" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="m15.6 13.4-5.8 3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  groups: (
    <>
      <circle cx="8" cy="9" r="2.4" stroke="currentColor" strokeWidth="1.75" />
      <circle cx="16" cy="9" r="2.4" stroke="currentColor" strokeWidth="1.75" />
      <path d="M3.6 18.2c.45-2.3 2.1-3.6 4.4-3.6 2.3 0 3.95 1.3 4.4 3.6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M12.4 14.7c.7-.25 1.5-.35 2.3-.15 1.9.3 3.3 1.5 3.9 3.65" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
  book: (
    <>
      <path d="M5 5.2A2.2 2.2 0 0 1 7.2 3H19.5v15.2H7.2A2.2 2.2 0 0 0 5 20.4V5.2Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="M5 5.2A2.2 2.2 0 0 1 7.2 7.4H19.5" stroke="currentColor" strokeWidth="1.75" />
    </>
  ),
  send: (
    <path d="m4.5 12 15-7.5-5.4 15-2.4-6.2L4.5 12Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
  ),
  package: (
    <>
      <path d="m12 3.2 8 4.4v8.8l-8 4.4-8-4.4V7.6l8-4.4Z" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
      <path d="m12 12 8-4.4M12 12v8.8M12 12 4 7.6" stroke="currentColor" strokeWidth="1.75" strokeLinejoin="round" />
    </>
  ),
  logout: (
    <>
      <path d="M10 7V5.5A1.5 1.5 0 0 1 11.5 4H19v16h-7.5A1.5 1.5 0 0 1 10 18.5V17" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="M4 12h10" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      <path d="m11 8.5 3.5 3.5L11 15.5" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  chevron: (
    <path d="m14 6-6 6 6 6" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
  ),
  search: (
    <>
      <circle cx="10.5" cy="10.5" r="5.75" stroke="currentColor" strokeWidth="1.75" />
      <path d="m15.2 15.2 4.3 4.3" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
    </>
  ),
}
