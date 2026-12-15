import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter, Route, Routes } from 'react-router'
import './index.css'
import AuthPage from './components/auth/AuthPage.tsx'
import App from './App.tsx'
import Nav from './components/shared/Nav.tsx'
import AccountPage from './components/account/AccountPage.tsx'
import MapPage from './components/map/MapPage.tsx'
import SearchPage from './components/search/SearchPage.tsx'
import TeamPage from './components/team/TeamPage.tsx'
import ErrorBoundary from './components/shared/ErrorBoundary.tsx'
import NotFoundPage from './components/shared/NotFoundPage.tsx'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <ErrorBoundary>
      <BrowserRouter>
        <a
          className="sr-only fixed left-4 top-4 z-[100] border-2 border-text-main bg-white px-4 py-3 font-bold focus:not-sr-only"
          href="#main-content"
        >
          Skip to main content
        </a>
        <div className="flex flex-col h-dvh">
          <Nav />
          <Routes>
            <Route path="/" element={<App />} />
            <Route path="/login" element={<AuthPage />} />
            <Route path="/account" element={<AccountPage />} />
            <Route path="/map" element={<MapPage />} />
            <Route path="/search" element={<SearchPage />} />
            <Route path="/teams" element={<TeamPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </div>
      </BrowserRouter>
    </ErrorBoundary>
  </StrictMode>,
)