import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ROUNDS } from '../data/rounds'
import { RoundPage } from './RoundPage'
import './update'
import './site.css'


const root = document.getElementById('root')!
createRoot(root).render(<StrictMode><RoundPage r={ROUNDS.find((r) => r.id === root.dataset.round)!} /></StrictMode>)
