import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { Container, Circle } from 'lucide-react';
import { ContainerList } from './components/ContainerList';
import { LogViewer } from './components/LogViewer';
import { useContainerEvents } from './hooks/useWebSocket';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 5000,
    },
  },
});

function Dashboard() {
  const [selectedContainerId, setSelectedContainerId] = useState<string | null>(null);
  const { connected: eventsConnected } = useContainerEvents();

  return (
    <div className="min-h-screen bg-gray-100">
      {/* Header */}
      <header className="bg-white shadow-sm border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Container className="text-blue-600" size={32} />
              <div>
                <h1 className="text-xl font-bold text-gray-900">Docker Dashboard</h1>
                <p className="text-sm text-gray-500">Manage your containers</p>
              </div>
            </div>
            <div className="flex items-center gap-2 text-sm text-gray-500">
              <Circle
                size={8}
                className={eventsConnected ? 'fill-green-500 text-green-500' : 'fill-red-500 text-red-500'}
              />
              {eventsConnected ? 'Connected' : 'Disconnected'}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="space-y-6">
          {/* Container List */}
          <ContainerList
            selectedContainerId={selectedContainerId}
            onSelectContainer={setSelectedContainerId}
          />

          {/* Log Viewer */}
          {selectedContainerId && (
            <LogViewer
              containerId={selectedContainerId}
              onClose={() => setSelectedContainerId(null)}
            />
          )}
        </div>
      </main>
    </div>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Dashboard />
    </QueryClientProvider>
  );
}

export default App;
