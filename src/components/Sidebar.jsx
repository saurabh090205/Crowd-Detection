import React from 'react'
import { 
  Video, 
  BarChart3, 
  Clock, 
  FileText, 
  Download, 
  Settings,
  ChevronRight 
} from 'lucide-react'

const Sidebar = ({ isOpen, activeTab, setActiveTab }) => {
  const menuItems = [
    { id: 'monitoring', icon: Video, label: 'Live Monitoring', badge: null },
    { id: 'analytics', icon: BarChart3, label: 'Crowd Analytics', badge: null },
    { id: 'historical', icon: Clock, label: 'Historical Data', badge: null },
    { id: 'logs', icon: FileText, label: 'System Logs', badge: '3' },
    { id: 'export', icon: Download, label: 'Export Reports', badge: null },
    { id: 'settings', icon: Settings, label: 'Settings', badge: null },
  ]

  if (!isOpen) return null

  return (
    <aside className="w-64 glass-effect border-r border-dark-border flex-shrink-0 relative z-20">
      <div className="p-6 space-y-2">
        {menuItems.map((item) => {
          const Icon = item.icon
          const isActive = activeTab === item.id
          
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id)}
              className={`
                w-full flex items-center justify-between px-4 py-3 rounded-lg
                transition-all duration-200 group
                ${isActive 
                  ? 'bg-neon-green/10 border border-neon-green/30 neon-glow' 
                  : 'hover:bg-dark-card border border-transparent'
                }
              `}
            >
              <div className="flex items-center space-x-3">
                <Icon 
                  className={`w-5 h-5 transition-colors ${
                    isActive ? 'text-neon-green' : 'text-gray-400 group-hover:text-neon-green'
                  }`} 
                />
                <span className={`text-sm font-medium ${
                  isActive ? 'text-neon-green' : 'text-gray-300'
                }`}>
                  {item.label}
                </span>
              </div>
              
              <div className="flex items-center space-x-2">
                {item.badge && (
                  <span className="px-2 py-0.5 bg-neon-red/20 text-neon-red text-xs rounded-full">
                    {item.badge}
                  </span>
                )}
                {isActive && (
                  <ChevronRight className="w-4 h-4 text-neon-green" />
                )}
              </div>
            </button>
          )
        })}
      </div>

      {/* Bottom Section */}
      <div className="absolute bottom-0 left-0 right-0 p-6 border-t border-dark-border">
        <div className="p-4 bg-dark-card rounded-lg border border-neon-blue/30">
          <div className="flex items-center space-x-2 mb-2">
            <div className="w-2 h-2 bg-neon-green rounded-full animate-pulse"></div>
            <span className="text-xs font-medium text-gray-400">System Health</span>
          </div>
          <div className="text-2xl font-bold text-neon-green">98.7%</div>
          <div className="text-xs text-gray-500 mt-1">All systems operational</div>
        </div>
      </div>
    </aside>
  )
}

export default Sidebar
