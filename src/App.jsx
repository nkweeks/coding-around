import { useEffect } from 'react'
import vimProtocolEntry from './vimProtocolEntry.js'
import vimArt from './assets/vim.webp'
import sudokuArt from './assets/sudoku.webp'
import './App.css'

const games = [
  {
    name: 'Vim Protocol',
    art: vimArt,
    detail: 'Learn Vim in 20 missions with BYTE, BLADE and the crew.',
    play: '/vim-protocol',
  },
  {
    name: 'Neon Sudoku Showdown',
    art: sudokuArt,
    detail: 'Play solo in your browser. Race or team up with friends on iOS.',
    play: '/neon-sudoku',
    store: 'https://apps.apple.com/app/id6782241344',
  },
]

function Game({ game }) {
  return (
    <article className="poster">
      <img src={game.art} alt="" width="1254" height="1254" fetchPriority="high" />
      <div className="description">
        <h2>{game.name}</h2>
        <p>{game.detail}</p>
        <div className="actions">
          <a href={game.play} aria-label={`Play in browser – ${game.name}`}>
            <svg viewBox="0 0 24 24" aria-hidden="true">
              <path fill="currentColor" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" d="M5 3 20 12 5 21Z" />
            </svg>
            Play in browser
          </a>
          {game.store && (
            <a className="store" href={game.store}>
              View on App Store
              <svg viewBox="0 0 24 24" aria-hidden="true">
                <path d="M4 20 20 4M6 4h14v14" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </a>
          )}
        </div>
      </div>
    </article>
  )
}

function VimProtocolPage() {
  useEffect(() => {
    window.location.replace(vimProtocolEntry)
  }, [])
  return <a href={vimProtocolEntry}>Open Vim Protocol</a>
}

export default function App() {
  const path = window.location.pathname.replace(/\/+$/, '')
  if (path === '/vim-protocol') return <VimProtocolPage />

  return (
    <>
      <header>
        <h1><img src="/coding-around-mark.svg?v=2" alt="" />Coding Around</h1>
        <a href="mailto:help@coding-around.com">
          <svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round">
            <rect x="2" y="4.5" width="20" height="15" rx="1.5" />
            <path d="m3 6 9 7 9-7" />
          </svg>
          help@coding-around.com
        </a>
      </header>
      <main>{games.map(game => <Game key={game.name} game={game} />)}</main>
      <footer>
        <span>© 2026 Nathaniel Weeks</span>
        <a href="/neon-sudoku/terms">Sudoku terms</a>
        <a href="/neon-sudoku/privacy">Privacy policy</a>
      </footer>
    </>
  )
}
