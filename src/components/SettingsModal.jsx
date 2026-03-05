import React, { useState } from 'react'
import { X, Settings, Camera, Cpu, Database } from 'lucide-react'

const SettingsModal = ({ isOpen, onClose, systemStatus }) => {
  const [streamUrl, setStreamUrl] = useState('http://192.0.0.4:8080/video')
  const [confidence, setConfidence] = useState(0.5)
  const [saving, setSaving] = useState(false)

  if (!isOpen) return null

  const handleSave = async () => {
    setSaving(true)
    try {
      const response = await fetch('http://localhost:8000/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          streamUrl,
          confidence 
        })
      })
      const data = await response.json()
      
      if (data.success) {
        alert('✅ Settings saved successfully!')
        onClose()
      } else {
        alert('❌ Failed to save settings')
      }
    } catch (error) {
      alert('❌ Error saving settings: ' + error.message)
    } finally {
      setSaving(false)
    }
  }

  const isDetecting = systemStatus === 'Running'

  return (
    <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50">
      <div className="glass-effect rounded-xl border border-dark-border p-6 max-w-2xl w-full mx-4 max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold flex items-center space-x-3">
            <Settings className="w-7 h-7 text-neon-blue" />
            <span>System Settings</span>
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-dark-card rounded-lg transition-colors"
          >
            <X className="w-6 h-6" />
          </button>
        </div>

        {/* Warning if detection is running */}
        {isDetecting && (
          <div className="mb-6 bg-neon-orange/10 border border-neon-orange/30 rounded-lg p-4">
            <p className="text-sm text-neon-orange flex items-center space-x-2">
              <span>⚠</span>
              <span>Stop detection before changing settings</span>
            </p>
          </div>
        )}

        <div className="space-y-6">
          {/* Camera Settings */}
          <div className="bg-dark-card border border-dark-border rounded-lg p-5">
            <div className="flex items-center space-x-2 mb-4">
              <Camera className="w-5 h-5 text-neon-green" />
              <h3 className="text-lg font-semibold">Camera Configuration</h3>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Stream URL
                </label>
                <input
                  type="text"
                  value={streamUrl}
                  onChange={(e) => setStreamUrl(e.target.value)}
                  placeholder="http://192.0.0.4:8080/video"
                  disabled={isDetecting}
                  className={`w-full px-4 py-3 bg-dark-bg border border-dark-border rounded-lg text-gray-100 focus:outline-none focus:border-neon-blue transition-colors ${
                    isDetecting ? 'opacity-50 cursor-not-allowed' : ''
                  }`}
                />
              </div>

              <div className="bg-dark-bg border border-dark-border rounded-lg p-4">
                <h4 className="text-sm font-semibold text-gray-300 mb-3">📝 URL Examples:</h4>
                <div className="space-y-2 text-xs">
                  <div className="flex items-start space-x-2">
                    <span className="text-gray-500">•</span>
                    <div>
                      <span className="text-gray-400">IP Camera (RTSP):</span>
                      <code className="block text-neon-green mt-1">rtsp://username:password@192.168.1.100:554/stream</code>
                    </div>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-gray-500">•</span>
                    <div>
                      <span className="text-gray-400">HTTP Stream:</span>
                      <code className="block text-neon-green mt-1">http://192.168.1.100:8080/video</code>
                    </div>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-gray-500">•</span>
                    <div>
                      <span className="text-gray-400">Webcam:</span>
                      <code className="block text-neon-green mt-1">0</code>
                    </div>
                  </div>
                  <div className="flex items-start space-x-2">
                    <span className="text-gray-500">•</span>
                    <div>
                      <span className="text-gray-400">Video File:</span>
                      <code className="block text-neon-green mt-1">C:/videos/crowd.mp4</code>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Detection Settings */}
          <div className="bg-dark-card border border-dark-border rounded-lg p-5">
            <div className="flex items-center space-x-2 mb-4">
              <Cpu className="w-5 h-5 text-neon-purple" />
              <h3 className="text-lg font-semibold">Detection Parameters</h3>
            </div>

            <div className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Confidence Threshold: {confidence.toFixed(2)}
                </label>
                <input
                  type="range"
                  min="0.1"
                  max="0.9"
                  step="0.05"
                  value={confidence}
                  onChange={(e) => setConfidence(parseFloat(e.target.value))}
                  disabled={isDetecting}
                  className="w-full"
                />
                <div className="flex justify-between text-xs text-gray-500 mt-1">
                  <span>More detections</span>
                  <span>More accurate</span>
                </div>
              </div>

              <div className="bg-dark-bg border border-dark-border rounded-lg p-3">
                <p className="text-xs text-gray-400">
                  Lower values detect more objects but may include false positives.
                  Higher values are more accurate but may miss some detections.
                </p>
              </div>
            </div>
          </div>

          {/* System Info */}
          <div className="bg-dark-card border border-dark-border rounded-lg p-5">
            <div className="flex items-center space-x-2 mb-4">
              <Database className="w-5 h-5 text-neon-orange" />
              <h3 className="text-lg font-semibold">System Information</h3>
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-gray-400">Backend:</span>
                <span className="ml-2 text-neon-green">http://localhost:8000</span>
              </div>
              <div>
                <span className="text-gray-400">WebSocket:</span>
                <span className="ml-2 text-neon-green">ws://localhost:8000/ws</span>
              </div>
              <div>
                <span className="text-gray-400">Model:</span>
                <span className="ml-2 text-gray-300">YOLOv8s</span>
              </div>
              <div>
                <span className="text-gray-400">Tracker:</span>
                <span className="ml-2 text-gray-300">ByteTrack</span>
              </div>
            </div>
          </div>
        </div>

        {/* Action Buttons */}
        <div className="flex space-x-3 mt-6">
          <button
            onClick={handleSave}
            disabled={isDetecting || saving}
            className={`flex-1 px-6 py-3 rounded-lg font-medium transition-all ${
              isDetecting || saving
                ? 'bg-gray-700 text-gray-500 cursor-not-allowed'
                : 'bg-neon-green text-black hover:bg-neon-green/90 hover:scale-105'
            }`}
          >
            {saving ? 'Saving...' : 'Save All Settings'}
          </button>
          <button
            onClick={() => {
              setShowSettings(false)
              setTempUrl(streamUrl)
              setConfidence(0.5)
            }}
            className="px-6 py-3 bg-dark-card hover:bg-dark-border rounded-lg font-medium transition-all"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  )
}

const LiveVideoPanel = ({ stats, systemStatus, onStart, onStop }) => {
  const [isRecording, setIsRecording] = useState(false)
  const [showSettings, setShowSettings] = useState(false)
  const [streamUrl, setStreamUrl] = useState('http://192.0.0.4:8080/video')
  const [tempUrl, setTempUrl] = useState(streamUrl)
  const videoRef = useRef(null)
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