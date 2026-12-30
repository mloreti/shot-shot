const PATHS = {
  rounds: 'M6 21V4M6 4.5c4-2 7 2 12 0v8c-5 2-8-2-12 0',
  trends: 'M4 17l5-5 4 3 7-8M15.5 7H20v4.5',
  practice: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16.5a4.500 4.500 0 1 0 0-9 4.500 4.500 0 0 0 0 9ZM12 12h.01',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5ZM9 19.500a2.500 2.500 0 1 0 0-5 2.500 2.500 0 0 0 0 5Z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  undo: 'M8 5L4 9l4 4M4 9h10a5.500 5.500 0 0 1 0 11h-3',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 5v14M5 12h14',
  filter: 'M4 6h16M7 12h10M10 18h4',
  delete: 'M9 6h11v12H9l-6-6 6-6ZM12.500 9.500l5 5M17.500 9.500l-5 5',
  down: 'M6 9l6 6 6-6',
} as const
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 24 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>
)
export const Mark = () => (
  <svg className="mark" width="30" height="30" viewBox="96 104 330 304" aria-hidden><g fill="none" strokeLinecap="round" strokeWidth="34"><path d="M112 392C132 250 214 168 330 152" stroke="var(--pine)" /><path d="M204 392C218 320 262 276 330 264" stroke="var(--gain)" /></g><circle cx="380" cy="148" r="38" fill="var(--pine)" /><circle cx="380" cy="260" r="38" fill="var(--gain)" /></svg>
)
