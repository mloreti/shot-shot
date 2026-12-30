import { StrictMode, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { useRegisterSW } from 'virtual:pwa-register/react'
import { DataProvider, useData } from './ui/data'
import { Home, NewRound, RoundView } from './ui/Rounds'
import { Play } from './ui/Play'
import { PracticePage } from './ui/Practice'
import { SettingsPage } from './ui/Settings'
import { Trends } from './ui/Stats'
import './style.css'

const TABS = [['#/', 'Rounds'], ['#/trends', 'Trends'], ['#/practice', 'Practice'], ['#/settings', 'Settings']] as const

function App() {
  const [hash, setHash] = useState(location.hash || '#/')
  const { rounds } = useData()
  useEffect(() => {
    const on = () => { setHash(location.hash || '#/'); window.scrollTo(0, 0) }
    addEventListener('hashchange', on)
    return () => removeEventListener('hashchange', on)
  }, [])
  const [, page, id] = hash.split('/')
  const data = rounds.find((r) => r.round.id === id)
  if (page === 'play' && data) return <Play data={data} />
  const view = page === 'new' ? <NewRound /> : page === 'round' && data ? <RoundView key={id} data={data} />
    : page === 'trends' ? <Trends /> : page === 'practice' ? <PracticePage /> : page === 'settings' ? <SettingsPage /> : <Home />
  const tab = ['trends', 'practice', 'settings'].includes(page ?? '') ? `#/${page}` : '#/'
  return <>{view}<nav className="tabs">{TABS.map(([h, t]) => <a key={h} href={h} aria-current={h === tab ? 'page' : undefined}>{t}</a>)}</nav></>
}

function UpdateBar() {
  const { needRefresh: [need], updateServiceWorker } = useRegisterSW()
  return need ? <div className="update"><span>A new version is ready.</span><button onClick={() => void updateServiceWorker(true)}>Update</button></div> : null
}

// Ask the browser not to clear saved rounds when space runs low
void navigator.storage?.persist?.()
createRoot(document.getElementById('root')!).render(<StrictMode><UpdateBar /><DataProvider><App /></DataProvider></StrictMode>)
