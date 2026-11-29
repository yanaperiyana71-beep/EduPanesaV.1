import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { FirestoreSyncProvider } from './context/FirestoreSyncContext.tsx';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <FirestoreSyncProvider>
      <App />
    </FirestoreSyncProvider>
  </ErrorBoundary>
);
