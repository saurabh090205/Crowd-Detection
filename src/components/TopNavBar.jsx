import React, { useState, useEffect } from 'react'
import { Menu, Bell, Settings, Cpu, Activity } from 'lucide-react'

const TopNavBar = ({ systemStatus, toggleSidebar }) => {
  const [currentTime, setCurrentTime] = useState(new Date())
  const [gpuUsage, setGpuUsage] = useState(67)

  useEffect(() => {
    const timer = setInterval(() => setCurrentTime(new Date()), 1000)
    return () => clearInterval(timer)
  }, [])

  const statusColors = {
    Running: 'text-neon-green',
    Stopped: 'text-gray-400',
    Error: 'text-neon-red'
  }

  return (
    <nav className="glass-effect border-b border-dark-border sticky top-0 z-50">
      <div className="px-6 py-4 flex items-center justify-between">
        {/* Left Section */}
        <div className="flex items-center space-x-6">
          <button 
            onClick={toggleSidebar}
            className="p-2 hover:bg-dark-card rounded-lg transition-colors"
          >
            <Menu className="w-5 h-5" />
          </button>
          
          <div className="flex items-center space-x-3">
            <div className="text-2xl">🎯</div>
            <div>
              <h1 className="text-xl font-bold bg-gradient-to-r from-neon-green to-neon-blue bg-clip-text text-transparent">
                CrowdVision AI
              </h1>
              <p className="text-xs text-gray-400">Smart City Surveillance</p>
            </div>
          </div>
        </div>

        {/* Center Section - Status */}
        <div className="hidden md:flex items-center space-x-6">
          <div className="flex items-center space-x-2 px-4 py-2 bg-dark-card rounded-lg border border-dark-border">
            <Activity className={`w-4 h-4 ${statusColors[systemStatus]} animate-pulse`} />
            <span className="text-sm font-medium">{systemStatus}</span>
          </div>

          <div className="flex items-center space-x-2 px-4 py-2 bg-dark-card rounded-lg border border-dark-border">
            <Cpu className="w-4 h-4 text-neon-blue" />
            <span className="text-sm">GPU: {gpuUsage}%</span>
            <div className="w-20 h-1.5 bg-gray-700 rounded-full overflow-hidden">
              <div 
                className="h-full bg-gradient-to-r from-neon-blue to-neon-purple transition-all duration-300"
                style={{ width: `${gpuUsage}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right Section */}
        <div className="flex items-center space-x-4">
          <div className="hidden lg:block text-sm font-mono text-gray-400">
            {currentTime.toLocaleTimeString()}
          </div>
          
          <button className="relative p-2 hover:bg-dark-card rounded-lg transition-colors">
            <Bell className="w-5 h-5" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-neon-red rounded-full animate-pulse"></span>
          </button>
          
          <button className="p-2 hover:bg-dark-card rounded-lg transition-colors">
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </div>
    </nav>
  )
}

export default TopNavBar
