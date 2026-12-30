const PATHS = {
  rounds: 'M6 21V4M6 4.5c4-2 7 2 12 0v8c-5 2-8-2-12 0',
  trends: 'M4 17l5-5 4 3 7-8M15.5 7H20v4.5',
  practice: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18ZM12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9ZM12 12h.01',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 9.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM9 19.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z',
  back: 'M15 5l-7 7 7 7',
  next: 'M9 5l7 7-7 7',
  undo: 'M8 5L4 9l4 4M4 9h10a5.5 5.5 0 0 1 0 11h-3',
  close: 'M6 6l12 12M18 6L6 18',
  trash: 'M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13M10 11v5M14 11v5',
  plus: 'M12 5v14M5 12h14',
  filter: 'M4 6h16M7 12h10M10 18h4',
  delete: 'M9 6h11v12H9l-6-6 6-6ZM12.5 9.5l5 5M17.5 9.5l-5 5',
  down: 'M6 9l6 6 6-6',
  map: 'M9 4L3 6.5v13L9 17l6 3 6-2.5v-13L15 7 9 4ZM9 4v13M15 7v13',
  photo: 'M12 3l9 5-9 5-9-5 9-5ZM3.5 12.5L12 17l8.5-4.5M3.5 16.5L12 21l8.5-4.5',
  keypad: 'M4.5 5h1.5v1.5h-1.5zM11.25 5h1.5v1.5h-1.5zM18 5h1.5v1.5h-1.5zM4.5 11h1.5v1.5h-1.5zM11.25 11h1.5v1.5h-1.5zM18 11h1.5v1.5h-1.5zM4.5 17h1.5v1.5h-1.5zM11.25 17h1.5v1.5h-1.5zM18 17h1.5v1.5h-1.5z',
} as const
export type IconName = keyof typeof PATHS
export const Icon = ({ name, size = 24 }: { name: IconName; size?: number }) => (
  <svg className="icon" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={PATHS[name]} /></svg>
)
export const Mark = () => (
  <svg className="mark" width="30" height="30" viewBox="96 104 330 304" aria-hidden><g fill="none" strokeLinecap="round" strokeWidth="34"><path d="M112 392C132 250 214 168 330 152" stroke="var(--pine)" /><path d="M204 392C218 320 262 276 330 264" stroke="var(--gain)" /></g><circle cx="380" cy="148" r="38" fill="var(--pine)" /><circle cx="380" cy="260" r="38" fill="var(--gain)" /></svg>
)
