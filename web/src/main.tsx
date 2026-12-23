import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fontsource/alegreya-sans/cyrillic-400.css'
import '@fontsource/alegreya-sans/latin-400.css'
import '@fontsource/alegreya-sans/cyrillic-700.css'
import '@fontsource/alegreya-sans/latin-700.css'
import '@fontsource/alegreya-sans/cyrillic-800.css'
import '@fontsource/alegreya-sans/latin-800.css'
import '@fontsource/cascadia-code/cyrillic-400.css'
import '@fontsource/cascadia-code/latin-400.css'
import './index.css'
import App from './App.tsx'

// айфон приближает страницу при вводе в поле мельче 16px, на других телефонах масштаб не трогаем
if (/iPhone|iPad/.test(navigator.userAgent)) document.querySelector('meta[name=viewport]')?.setAttribute('content', 'width=device-width, initial-scale=1, maximum-scale=1, viewport-fit=cover')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
