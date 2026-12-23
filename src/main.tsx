import { createRoot } from 'react-dom/client';
import { App } from './App';
import { currentMobileDevice } from './mobile/device';
import { MobileExperience } from './mobile/MobileExperience';
import './styles/index.css';

createRoot(document.getElementById('root')!).render(currentMobileDevice() ? <MobileExperience /> : <App />);
