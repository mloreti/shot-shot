import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { DataProvider, useData } from './ui/data'
import { Home, NewRound, RoundView } from './ui/Rounds'
import { CourseEditor, CoursesPage, NewCourse } from './ui/Courses'
import { Play } from './ui/Play'
import { PracticePage } from './ui/Practice'
import { SettingsPage } from './ui/Settings'
import { Trends } from './ui/Stats'
import { Icon, type IconName } from './ui/Icon'
import './style.css'

const TABS: [string, string, IconName][] = [['#/', 'Rounds', 'rounds'], ['#/courses', 'Courses', 'map'], ['#/trends', 'Trends', 'trends'], ['#/practice', 'Practice', 'practice'], ['#/settings', 'Settings', 'settings']]

function App() {
  const [hash, setHash] = useState(location.hash || '#/')
  const { rounds, courses } = useData()
  useEffect(() => {
    const on = () => { setHash(location.hash || '#/'); window.scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const [, page, id] = hash.split('/')
  const data = rounds.find((r) => r.round.id === id)
  if (page === 'play' && data) return <Play data={data} />
  const course = courses.find((c) => c.id === id)
  if (page === 'course' && course) return <CourseEditor key={id} course={course} />
  const view = page === 'new' ? <NewRound /> : page === 'round' && data ? <RoundView key={id} data={data} />
    : page === 'trends' ? <Trends /> : page === 'practice' ? <PracticePage /> : page === 'settings' ? <SettingsPage /> : page === 'courses' ? <CoursesPage /> : page === 'new-course' ? <NewCourse /> : <Home />
  const tab = page === 'new-course' ? '#/courses' : ['courses', 'trends', 'practice', 'settings'].includes(page ?? '') ? `#/${page}` : '#/'
  return <>{view}<nav className="tabs">{TABS.map(([h, t, icon]) => <a key={h} href={h} aria-current={h === tab ? 'page' : undefined}><Icon name={icon} />{t}</a>)}</nav></>
}

/** Switches to the waiting version, then always reloads. The plugin's own reload is skipped on a page opened before the app was installed. */
async function applyUpdate() {
  let done = false
  const reload = () => { if (!done) { done = true; location.reload() } }
  setTimeout(reload, 4000)
  const next = (await navigator.serviceWorker?.getRegistration())?.waiting
  if (!next) return reload()
  next.addEventListener('statechange', () => { if (next.state === 'activated') reload() })
  next.postMessage({ type: 'SKIP_WAITING' })
}
function UpdateBar() {
  const { needRefresh: [need] } = useRegisterSW()
  const [busy, setBusy] = useState(false)
  return need ? <div className="update"><span>{busy ? 'Updating…' : 'A new version is ready.'}</span><button className="small" disabled={busy} onClick={() => { setBusy(true); applyUpdate().catch(() => location.reload()) }}>Update</button></div> : null
}

// Ask the browser not to clear saved rounds when space runs low
void navigator.storage?.persist?.()
createRoot(document.getElementById('root')!).render(<StrictMode><UpdateBar /><DataProvider><App /></DataProvider></StrictMode>)
