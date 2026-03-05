import React, { useState, useEffect, useRef } from 'react'
import TopNavBar from './components/TopNavBar'
import Sidebar from './components/Sidebar'
import LiveVideoPanel from './components/LiveVideoPanel'
import StatsCards from './components/StatsCards'
import AnalyticsCharts from './components/AnalyticsCharts'
import TerminalConsole from './components/TerminalConsole'
import AIInsights from './components/AIInsights'
import ZoneMonitor from './components/ZoneMonitor'

const WS_URL = 'ws://localhost:8000/ws'
const API_URL = 'http://localhost:8000/api'

function App() {
  const [sidebarOpen, setSidebarOpen] = useState(true)
  const [systemStatus, setSystemStatus] = useState('Stopped')
  const [activeTab, setActiveTab] = useState('monitoring')
  const [logs, setLogs] = useState([])
  const [videoFrame, setVideoFrame] = useState(null)
  const wsRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  
  // Real-time data from backend
  const [stats, setStats] = useState({
    visiblePeople: 0,
    totalTracked: 0,
    density: 0.0,
    fps: 0,
    densityLevel: 'LOW',
    detections: [],
    zoneStats: {}
  })

  // WebSocket connection
  useEffect(() => {
    connectWebSocket()
    
    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [])

  const connectWebSocket = () => {
    try {
      const ws = new WebSocket(WS_URL)
      
      ws.onopen = () => {
        console.log('WebSocket connected')
        addLog('Connected to backend server', 'success')
      }
      
      ws.onmessage = (event) => {
        const message = JSON.parse(event.data)
        
        if (message.type === 'stats') {
          setStats({
            visiblePeople: message.data.visiblePeople,
            totalTracked: message.data.totalTracked,
            density: message.data.density,
            fps: message.data.fps,
            densityLevel: message.data.densityLevel,
            detections: message.data.detections || [],
            zoneStats: message.data.zoneStats || {}
          })
          
          // Update video frame if present
          if (message.frame) {
            console.log('Received video frame, length:', message.frame.length)
            setVideoFrame(message.frame)
          } else {
            console.log('Stats received but no frame data')
          }
        } else if (message.type === 'log') {
          addLog(message.data.message, message.data.type, message.data.time)
        } else if (message.type === 'status') {
          setSystemStatus(message.data.isRunning ? 'Running' : 'Stopped')
          if (message.data.stats) {
            setStats({
              visiblePeople: message.data.stats.visiblePeople || 0,
              totalTracked: message.data.stats.totalTracked || 0,
              density: message.data.stats.density || 0,
              fps: message.data.stats.fps || 0,
              densityLevel: message.data.stats.densityLevel || 'LOW',
              detections: message.data.stats.detections || [],
              zoneStats: message.data.stats.zoneStats || {}
            })
          }
        }
      }
      
      ws.onerror = (error) => {
        console.error('WebSocket error:', error)
        addLog('WebSocket connection error', 'error')
      }
      
      ws.onclose = () => {
        console.log('WebSocket disconnected')
        addLog('Disconnected from backend. Reconnecting...', 'warning')
        wsRef.current = null
        
        // Attempt to reconnect after 3 seconds
        reconnectTimeoutRef.current = setTimeout(() => {
          connectWebSocket()
        }, 3000)
      }
      
      wsRef.current = ws
    } catch (error) {
      console.error('Failed to connect WebSocket:', error)
      addLog('Failed to connect to backend', 'error')
    }
  }

  const addLog = (message, type = 'info', time = null) => {
    const logTime = time || new Date().toLocaleTimeString()
    setLogs(prev => {
      const newLogs = [...prev, { time: logTime, type, message }]
      // Keep only last 100 logs for performance
      return newLogs.slice(-100)
    })
  }

  const startDetection = async (config = {}) => {
    try {
      const response = await fetch(`${API_URL}/start`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      })
      const data = await response.json()
      
      if (data.success) {
        setSystemStatus('Running')
        addLog('Detection started successfully', 'success')
      } else {
        addLog(data.message, 'error')
      }
    } catch (error) {
      addLog('Failed to start detection', 'error')
      console.error(error)
    }
  }

  const stopDetection = async () => {
    try {
      const response = await fetch(`${API_URL}/stop`, {
        method: 'POST'
      })
      const data = await response.json()
      
      if (data.success) {
        setSystemStatus('Stopped')
        addLog('Detection stopped', 'info')
      }
    } catch (error) {
      addLog('Failed to stop detection', 'error')
      console.error(error)
    }
  }

  return (
    <div className="min-h-screen bg-dark-bg flex overflow-hidden">
      {/* Animated background particles */}
      <div className="fixed inset-0 overflow-hidden pointer-events-none">
        <div className="absolute w-96 h-96 bg-neon-green/5 rounded-full blur-3xl -top-48 -left-48 animate-pulse-slow"></div>
        <div className="absolute w-96 h-96 bg-neon-blue/5 rounded-full blur-3xl top-1/2 right-0 animate-pulse-slow" style={{animationDelay: '1s'}}></div>
        <div className="absolute w-96 h-96 bg-neon-purple/5 rounded-full blur-3xl bottom-0 left-1/3 animate-pulse-slow" style={{animationDelay: '2s'}}></div>
      </div>

      {/* Sidebar */}
      <Sidebar 
        isOpen={sidebarOpen} 
        activeTab={activeTab}
        setActiveTab={setActiveTab}
      />

      {/* Main Content */}
      <div className="flex-1 flex flex-col relative z-10">
        {/* Top Navigation */}
        <TopNavBar 
          systemStatus={systemStatus}
          toggleSidebar={() => setSidebarOpen(!sidebarOpen)}
        />

        {/* Dashboard Content */}
        <main className="flex-1 overflow-auto p-6 space-y-6">
          {/* Stats Cards Row */}
          <StatsCards stats={stats} />

          {/* Main Grid Layout */}
          <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
            {/* Left Column - Video Feed */}
            <div className="xl:col-span-2">
              <LiveVideoPanel 
                stats={stats}
                systemStatus={systemStatus}
                onStart={startDetection}
                onStop={stopDetection}
                videoFrame={videoFrame}
              />
            </div>

            {/* Right Column - Terminal */}
            <div className="xl:col-span-1">
              <TerminalConsole logs={logs} setLogs={setLogs} />
            </div>
          </div>

          {/* Analytics Charts */}
          <AnalyticsCharts />

          {/* Zone Monitor */}
          <ZoneMonitor zoneStats={stats.zoneStats} />

          {/* AI Insights */}
          <AIInsights stats={stats} />
        </main>
      </div>
    </div>
  )
}

export default App
