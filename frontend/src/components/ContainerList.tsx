import { useState, useMemo } from 'react';
import { RefreshCw, Box, ChevronLeft, ChevronRight, Search, X } from 'lucide-react';
import { useContainers } from '../hooks/useContainers';
import { ContainerRow } from './ContainerRow';

interface ContainerListProps {
  selectedContainerId: string | null;
  onSelectContainer: (id: string) => void;
}

const ITEMS_PER_PAGE = 10;

export function ContainerList({ selectedContainerId, onSelectContainer }: ContainerListProps) {
  const { data: containers, isLoading, error, refetch, isFetching } = useContainers();
  const [filter, setFilter] = useState<'all' | 'running' | 'stopped'>('all');
  const [search, setSearch] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const filteredContainers = useMemo(() => {
    return containers?.filter((c) => {
      // Status filter
      if (filter === 'running' && c.state !== 'running' && c.state !== 'paused') return false;
      if (filter === 'stopped' && c.state !== 'exited' && c.state !== 'created' && c.state !== 'dead') return false;
      
      // Search filter
      if (search) {
        const searchLower = search.toLowerCase();
        return (
          c.name.toLowerCase().includes(searchLower) ||
          c.image.toLowerCase().includes(searchLower) ||
          c.id.toLowerCase().includes(searchLower)
        );
      }
      
      return true;
    }) || [];
  }, [containers, filter, search]);

  // Pagination calculations
  const totalItems = filteredContainers.length;
  const totalPages = Math.ceil(totalItems / ITEMS_PER_PAGE);
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE;
  const endIndex = Math.min(startIndex + ITEMS_PER_PAGE, totalItems);
  const paginatedContainers = filteredContainers.slice(startIndex, endIndex);

  // Reset to page 1 when filter or search changes
  const handleFilterChange = (newFilter: 'all' | 'running' | 'stopped') => {
    setFilter(newFilter);
    setCurrentPage(1);
  };

  const handleSearchChange = (value: string) => {
    setSearch(value);
    setCurrentPage(1);
  };

  if (error) {
    return (
      <div className="bg-red-50 border border-red-200 rounded-lg p-4">
        <p className="text-red-800">Error loading containers: {error.message}</p>
        <button
          onClick={() => refetch()}
          className="mt-2 text-sm text-red-600 hover:text-red-800 underline"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="bg-white rounded-lg shadow">
      {/* Header */}
      <div className="px-4 py-3 border-b border-gray-200">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <Box className="text-blue-600" size={22} />
            <h2 className="text-lg font-semibold text-gray-900">Containers</h2>
            <span className="bg-gray-100 text-gray-600 px-2 py-0.5 rounded-full text-sm">
              {totalItems}
            </span>
          </div>
          <div className="flex items-center gap-3 flex-1 max-w-2xl">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={16} />
              <input
                type="text"
                value={search}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder="Search by name, image, or ID..."
                className="w-full pl-9 pr-8 py-1.5 text-sm border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
              />
              {search && (
                <button
                  onClick={() => handleSearchChange('')}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600"
                >
                  <X size={16} />
                </button>
              )}
            </div>
            {/* Filter */}
            <select
              value={filter}
              onChange={(e) => handleFilterChange(e.target.value as 'all' | 'running' | 'stopped')}
              className="text-sm border border-gray-300 rounded-md px-3 py-1.5 focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="all">All</option>
              <option value="running">Running</option>
              <option value="stopped">Stopped</option>
            </select>
            {/* Refresh */}
            <button
              onClick={() => refetch()}
              disabled={isFetching}
              className="flex items-center gap-2 text-sm text-gray-600 hover:text-gray-900 disabled:opacity-50"
            >
              <RefreshCw size={16} className={isFetching ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Table */}
      {isLoading ? (
        <div className="p-8 text-center text-gray-500">
          <RefreshCw size={24} className="animate-spin mx-auto mb-2" />
          Loading containers...
        </div>
      ) : filteredContainers.length === 0 ? (
        <div className="p-8 text-center text-gray-500">
          <Box size={48} className="mx-auto mb-4 opacity-20" />
          <p>{search ? 'No containers match your search' : 'No containers found'}</p>
          {search && (
            <button
              onClick={() => handleSearchChange('')}
              className="mt-2 text-sm text-blue-600 hover:text-blue-800 underline"
            >
              Clear search
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto max-h-[400px] overflow-y-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50 sticky top-0">
                <tr>
                  <th className="px-4 py-2 text-center text-xs font-medium text-gray-500 uppercase tracking-wider w-12">
                    #
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Name
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Image
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    State
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Status
                  </th>
                  <th className="px-4 py-2 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Ports
                  </th>
                  <th className="px-4 py-2 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-200">
                {paginatedContainers.map((container, index) => (
                  <ContainerRow
                    key={container.id}
                    container={container}
                    serialNumber={startIndex + index + 1}
                    onViewLogs={onSelectContainer}
                    isSelected={container.id === selectedContainerId}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
              <div className="text-sm text-gray-500">
                Showing {startIndex + 1}-{endIndex} of {totalItems} containers
              </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronLeft size={18} />
                </button>
                <div className="flex items-center gap-1">
                  {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
                    <button
                      key={page}
                      onClick={() => setCurrentPage(page)}
                      className={`px-3 py-1 text-sm rounded ${
                        page === currentPage
                          ? 'bg-blue-600 text-white'
                          : 'text-gray-600 hover:bg-gray-100'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 text-gray-500 hover:text-gray-700 hover:bg-gray-100 rounded disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={18} />
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
