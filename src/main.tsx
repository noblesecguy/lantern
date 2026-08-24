import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import JarPage from './pages/JarPage';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <JarPage />
  </StrictMode>,
);
