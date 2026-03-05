import React, { useState, useRef } from 'react'
import { Play, Square, Camera, Circle, Download, Settings, X, Eye, EyeOff, Activity, Maximize, ZoomIn, ZoomOut, TrendingUp } from 'lucide-react'
import { api } from '../services/api'

const LiveVideoPanel = ({ stats, systemStatus, onStart, onStop, videoFrame }) => {
  const [isRecording, setIsRecording] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [streamUrl, setStreamUrl] = useState('0')  // Default to webcam
  const [tempUrl, setTempUrl] = useState(streamUrl)
  const [showHeatmap, setShowHeatmap] = useState(false)
  const [showTrails, setShowTrails] = useState(true)
  const [showGrid, setShowGrid] = useState(true)
  const [zoomLevel, setZoomLevel] = useState(1)
  const [isFullscreen, setIsFullscreen] = useState(false)
  const videoRef = useRef(null)
  const containerRef = useRef(null)
  const isDetecting = systemStatus === 'Running'

  const handleStartDetection = () => {
    onStart({ streamUrl })
  }

  const handleStopDetection = () => {
    onStop()
  }

  const handleSaveSettings = async () => {
    try {
      const response = await fetch('http://localhost:8000/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ streamUrl: tempUrl })
      })
      const data = await response.json()
      
      if (data.success) {
        setStreamUrl(tempUrl)
        setShowSettings(false)
        alert('Stream URL updated successfully!')
      }
    } catch (error) {
      alert('Failed to update stream URL')
      console.error(error)
    }
  }

  const handleSnapshot = () => {
    if (videoFrame) {
      // Create a download link for the current frame
      const link = document.createElement('a')
      link.href = `data:image/jpeg;base64,${videoFrame}`
      link.download = `snapshot_${new Date().toISOString().replace(/[:.]/g, '-')}.jpg`
      document.body.appendChild(link)
      link.click()
      document.body.removeChild(link)
      console.log('Snapshot saved')
    } else {
      alert('No video frame available to capture')
    }
  }

  const handleRecord = () => {
    setIsRecording(!isRecording)
    if (!isRecording) {
      console.log('Recording started')
      // In a real implementation, you would start recording frames
    } else {
      console.log('Recording stopped')
      // In a real implementation, you would stop and save the recording
    }
  }

  const toggleGrid = async () => {
    const newValue = !showGrid
    setShowGrid(newValue)
    try {
      await api.toggleGrid(newValue, null)
    } catch (error) {
      console.error('Failed to toggle grid:', error)
    }
  }

  const toggleHeatmap = async () => {
    const newValue = !showHeatmap
    setShowHeatmap(newValue)
    try {
      await api.toggleGrid(null, newValue)
    } catch (error) {
      console.error('Failed to toggle heatmap:', error)
    }
  }

  const handleZoomIn = () => {
    setZoomLevel(prev => Math.min(prev + 0.25, 3))
  }

  const handleZoomOut = () => {
    setZoomLevel(prev => Math.max(prev - 0.25, 1))
  }

  const toggleFullscreen = () => {
    if (!document.fullscreenElement) {
      containerRef.current?.requestFullscreen()
      setIsFullscreen(true)
    } else {
      document.exitFullscreen()
      setIsFullscreen(false)
    }
  }

  return (
    <div ref={containerRef} className="glass-effect rounded-xl border border-dark-border overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-3 h-3 bg-neon-red rounded-full animate-pulse"></div>
          <h2 className="text-lg font-semibold">Live Camera Feed</h2>
          <span className="px-2 py-1 bg-neon-green/10 text-neon-green text-xs rounded-full border border-neon-green/30">
            CCTV-01
          </span>
        </div>
        <div className="flex items-center space-x-4">
          <div className="text-sm text-gray-400 font-mono">
            {new Date().toLocaleTimeString()}
          </div>
          <div className="flex items-center space-x-2">
            <button
              onClick={toggleGrid}
              className={`p-2 rounded-lg transition-colors ${
                showGrid ? 'bg-neon-green/20 text-neon-green' : 'bg-dark-card text-gray-400'
              }`}
              title={showGrid ? "Hide Grid" : "Show Grid"}
            >
              <Activity className="w-5 h-5" />
            </button>
            <button
              onClick={toggleHeatmap}
              className={`p-2 rounded-lg transition-colors ${
                showHeatmap ? 'bg-neon-orange/20 text-neon-orange' : 'bg-dark-card text-gray-400'
              }`}
              title={showHeatmap ? "Hide Heatmap" : "Show Heatmap"}
            >
              {showHeatmap ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
            </button>
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 hover:bg-dark-card rounded-lg transition-colors"
              title="Stream Settings"
            >
              <Settings className="w-5 h-5 text-gray-400 hover:text-neon-blue" />
            </button>
          </div>
        </div>
      </div>

      {/* Main Content Area - Video + Stats Side by Side */}
      <div className="flex flex-col lg:flex-row">
        {/* Video Container */}
        <div className="flex-1 relative bg-black aspect-video overflow-hidden">
        {/* Video Feed */}
        {videoFrame ? (
          <div className="w-full h-full flex items-center justify-center overflow-hidden">
            <img 
              src={`data:image/jpeg;base64,${videoFrame}`}
              alt="Live Feed"
              className="w-full h-full object-contain transition-transform duration-200"
              style={{ 
                imageRendering: 'high-quality',
                WebkitImageSmoothing: 'high',
                imageSmoothing: 'high',
                transform: `scale(${zoomLevel})`
              }}
              onError={(e) => {
                console.error('Image load error:', e)
              }}
              onLoad={() => {
                console.log('Frame loaded successfully')
              }}
            />
          </div>
        ) : (
          <div className="absolute inset-0 bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
            <div className="absolute inset-0 flex items-center justify-center">
              <div className="text-center space-y-4">
                <div className="text-6xl">📹</div>
                <p className="text-gray-400">
                  {isDetecting ? 'Connecting to camera...' : 'Camera Feed - Click Start Detection'}
                </p>
                {isDetecting && (
                  <div className="flex items-center justify-center space-x-2">
                    <div className="w-2 h-2 bg-neon-green rounded-full animate-pulse"></div>
                    <span className="text-neon-green text-sm">Detection Active</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Recording Indicator - Top Right Only */}
        {isRecording && (
          <div className="absolute top-4 right-4 flex items-center space-x-2 glass-effect px-3 py-2 rounded-lg backdrop-blur-md">
            <Circle className="w-3 h-3 text-neon-red fill-current animate-pulse" />
            <span className="text-sm text-neon-red font-medium">REC</span>
            <span className="text-xs text-gray-400">{new Date().toLocaleTimeString()}</span>
          </div>
        )}

        {/* Density Level Indicator - Top Right */}
        {!isRecording && isDetecting && (
          <div className="absolute top-4 right-4">
            <div className={`glass-effect px-4 py-2 rounded-lg backdrop-blur-md border-2 ${
              stats.densityLevel === 'HIGH' ? 'border-neon-red' :
              stats.densityLevel === 'MEDIUM' ? 'border-neon-orange' :
              'border-neon-green'
            }`}>
              <div className="flex items-center space-x-2">
                <div className={`w-3 h-3 rounded-full ${
                  stats.densityLevel === 'HIGH' ? 'bg-neon-red animate-pulse' :
                  stats.densityLevel === 'MEDIUM' ? 'bg-neon-orange' :
                  'bg-neon-green'
                }`}></div>
                <span className={`text-sm font-bold ${
                  stats.densityLevel === 'HIGH' ? 'text-neon-red' :
                  stats.densityLevel === 'MEDIUM' ? 'text-neon-orange' :
                  'text-neon-green'
                }`}>
                  {stats.densityLevel}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Zoom and Fullscreen Controls - Bottom Right */}
        {videoFrame && (
          <div className="absolute bottom-4 right-4 flex items-center space-x-2">
            <button
              onClick={handleZoomOut}
              disabled={zoomLevel <= 1}
              className={`glass-effect p-2 rounded-lg backdrop-blur-md transition-all ${
                zoomLevel <= 1 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-dark-card'
              }`}
              title="Zoom Out"
            >
              <ZoomOut className="w-5 h-5" />
            </button>
            <div className="glass-effect px-3 py-2 rounded-lg backdrop-blur-md text-sm font-mono">
              {(zoomLevel * 100).toFixed(0)}%
            </div>
            <button
              onClick={handleZoomIn}
              disabled={zoomLevel >= 3}
              className={`glass-effect p-2 rounded-lg backdrop-blur-md transition-all ${
                zoomLevel >= 3 ? 'opacity-50 cursor-not-allowed' : 'hover:bg-dark-card'
              }`}
              title="Zoom In"
            >
              <ZoomIn className="w-5 h-5" />
            </button>
            <button
              onClick={toggleFullscreen}
              className="glass-effect p-2 rounded-lg backdrop-blur-md hover:bg-dark-card transition-all"
              title="Fullscreen"
            >
              <Maximize className="w-5 h-5" />
            </button>
          </div>
        )}
        </div>

        {/* Stats Panel - Separate Container */}
        <div className="lg:w-80 bg-dark-card border-l border-dark-border p-4 space-y-3">
        <h3 className="text-sm font-semibold text-gray-300 mb-3 flex items-center space-x-2">
          <TrendingUp className="w-4 h-4 text-neon-blue" />
          <span>Live Statistics</span>
        </h3>
        
        <div className="space-y-2">
          <div className="bg-dark-bg rounded-lg p-3 border border-dark-border">
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-sm">Visible People</span>
              <span className="text-neon-green font-bold text-2xl">{stats.visiblePeople}</span>
            </div>
          </div>

          <div className="bg-dark-bg rounded-lg p-3 border border-dark-border">
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-sm">Total Tracked</span>
              <span className="text-neon-blue font-bold text-2xl">{stats.totalTracked}</span>
            </div>
          </div>

          <div className="bg-dark-bg rounded-lg p-3 border border-dark-border">
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-sm">Density</span>
              <div className="text-right">
                <span className="text-neon-orange font-bold text-2xl">{stats.density.toFixed(2)}</span>
                <span className="block text-xs text-gray-500 mt-1">({stats.densityLevel})</span>
              </div>
            </div>
          </div>

          <div className="bg-dark-bg rounded-lg p-3 border border-dark-border">
            <div className="flex items-center justify-between">
              <span className="text-gray-400 text-sm">FPS</span>
              <span className="text-neon-green font-bold text-2xl">{stats.fps}</span>
            </div>
          </div>

          {stats.detections && stats.detections.length > 0 && (
            <div className="bg-dark-bg rounded-lg p-3 border border-dark-border">
              <div className="text-gray-400 text-sm mb-2">Active IDs ({stats.detections.length})</div>
              <div className="flex flex-wrap gap-1 max-h-32 overflow-y-auto">
                {stats.detections.slice(0, 15).map(det => (
                  <span key={det.id} className="px-2 py-1 bg-neon-purple/20 text-neon-purple text-xs rounded border border-neon-purple/30">
                    {det.id}
                  </span>
                ))}
                {stats.detections.length > 15 && (
                  <span className="px-2 py-1 text-gray-500 text-xs">
                    +{stats.detections.length - 15}
                  </span>
                )}
              </div>
            </div>
          )}
        </div>
        </div>
      </div>

      {/* Settings Modal */}
      {showSettings && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50">
          <div className="glass-effect rounded-xl border border-dark-border p-6 max-w-md w-full mx-4">
            <div className="flex items-center justify-between mb-6">
              <h3 className="text-xl font-semibold flex items-center space-x-2">
                <Settings className="w-6 h-6 text-neon-blue" />
                <span>Stream Settings</span>
              </h3>
              <button
                onClick={() => {
                  setShowSettings(false)
                  setTempUrl(streamUrl)
                }}
                className="p-2 hover:bg-dark-card rounded-lg transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Camera Stream URL
                </label>
                <input
                  type="text"
                  value={tempUrl}
                  onChange={(e) => setTempUrl(e.target.value)}
                  placeholder="http://192.0.0.4:8080/video"
                  className="w-full px-4 py-3 bg-dark-card border border-dark-border rounded-lg text-gray-100 focus:outline-none focus:border-neon-blue transition-colors"
                  disabled={isDetecting}
                />
                <p className="text-xs text-gray-500 mt-2">
                  Examples: RTSP, HTTP stream, or 0 for webcam
                </p>
              </div>

              <div className="bg-dark-card border border-dark-border rounded-lg p-4">
                <h4 className="text-sm font-semibold text-gray-300 mb-2">Common Formats:</h4>
                <ul className="text-xs text-gray-400 space-y-1">
                  <li>• IP Camera: <code className="text-neon-green">rtsp://user:pass@ip:554/stream</code></li>
                  <li>• HTTP Stream: <code className="text-neon-green">http://ip:8080/video</code></li>
                  <li>• Webcam: <code className="text-neon-green">0</code></li>
                  <li>• Video File: <code className="text-neon-green">path/to/video.mp4</code></li>
                </ul>
              </div>

              {isDetecting && (
                <div className="bg-neon-orange/10 border border-neon-orange/30 rounded-lg p-3">
                  <p className="text-sm text-neon-orange">
                    ⚠ Stop detection before changing stream URL
                  </p>
                </div>
              )}

              <div className="flex space-x-3">
                <button
                  onClick={handleSaveSettings}
                  disabled={isDetecting}
                  className={`flex-1 px-4 py-3 rounded-lg font-medium transition-all ${
                    isDetecting
                      ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                      : 'bg-neon-blue text-white hover:bg-neon-blue/90'
                  }`}
                >
                  Save Settings
                </button>
                <button
                  onClick={() => {
                    setShowSettings(false)
                    setTempUrl(streamUrl)
                  }}
                  className="px-4 py-3 bg-dark-card hover:bg-dark-border rounded-lg font-medium transition-all"
                >
                  Cancel
                </button>
              </div>
            </div>
          </div>
        </div>
      )}


      {/* Controls */}
      <div className="px-6 py-4 border-t border-dark-border">
        <div className="flex items-center justify-center space-x-4">
          <button
            onClick={handleStartDetection}
            disabled={isDetecting}
            className={`
              flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-all
              ${isDetecting 
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
                : 'bg-neon-green text-black hover:bg-neon-green/90 hover:scale-105'
              }
            `}
          >
            <Play className="w-5 h-5" />
            <span>Start Detection</span>
          </button>

          <button
            onClick={handleStopDetection}
            disabled={!isDetecting}
            className={`
              flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-all
              ${!isDetecting 
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed' 
                : 'bg-neon-red text-white hover:bg-neon-red/90 hover:scale-105'
              }
            `}
          >
            <Square className="w-5 h-5" />
            <span>Stop Detection</span>
          </button>

          <button
            onClick={handleSnapshot}
            className="flex items-center space-x-2 px-6 py-3 bg-dark-card hover:bg-dark-border rounded-lg font-medium transition-all hover:scale-105"
          >
            <Camera className="w-5 h-5" />
            <span>Snapshot</span>
          </button>

          <button
            onClick={handleRecord}
            className={`
              flex items-center space-x-2 px-6 py-3 rounded-lg font-medium transition-all hover:scale-105
              ${isRecording 
                ? 'bg-neon-red text-white' 
                : 'bg-dark-card hover:bg-dark-border'
              }
            `}
          >
            <Circle className={`w-5 h-5 ${isRecording ? 'fill-current' : ''}`} />
            <span>Record</span>
          </button>
        </div>
      </div>
    </div>
  )
}

export default LiveVideoPanel
