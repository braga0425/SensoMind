import { TooltipProvider } from '@/components/ui/tooltip';
import { SessionProvider } from '@/context/SessionContext';
import { SettingsProvider } from '@/context/SettingsContext';
import Dashboard from '@/pages/Dashboard';

export default function App() {
  return (
    <SettingsProvider>
      <SessionProvider>
        <TooltipProvider delayDuration={300}>
          <Dashboard />
        </TooltipProvider>
      </SessionProvider>
    </SettingsProvider>
  );
}
