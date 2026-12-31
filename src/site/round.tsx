import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { registerSW } from 'virtual:pwa-register'
import { ROUNDS } from '../data/rounds'
import { RoundPage } from './RoundPage'
import './site.css'

registerSW({ immediate: true })
const root = document.getElementById('root')!
createRoot(root).render(<StrictMode><RoundPage r={ROUNDS.find((r) => r.id === root.dataset.round)!} /></StrictMode>)
