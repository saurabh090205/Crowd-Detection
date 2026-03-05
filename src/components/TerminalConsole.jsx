import React, { useEffect, useRef } from 'react'
import { Terminal, Trash2, Download } from 'lucide-react'

const TerminalConsole = ({ logs, setLogs }) => {
  const consoleRef = useRef(null)

  useEffect(() => {
    // Auto-scroll to bottom
    if (consoleRef.current) {
      consoleRef.current.scrollTop = consoleRef.current.scrollHeight
    }
  }, [logs])

  const getLogColor = (type) => {
    switch(type) {
      case 'success': return 'text-neon-green'
      case 'warning': return 'text-neon-orange'
      case 'error': return 'text-neon-red'
      default: return 'text-gray-400'
    }
  }

  const getLogIcon = (type) => {
    switch(type) {
      case 'success': return '✓'
      case 'warning': return '⚠'
      case 'error': return '✗'
      default: return '•'
    }
  }

  const clearLogs = () => {
    setLogs([])
  }

  const exportLogs = () => {
    const logText = logs.map(log => `[${log.time}] ${log.type.toUpperCase()}: ${log.message}`).join('\n')
    const blob = new Blob([logText], { type: 'text/plain' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `logs_${new Date().toISOString().slice(0, 10)}.txt`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="glass-effect rounded-xl border border-dark-border overflow-hidden h-full flex flex-col">
      {/* Header */}
      <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Terminal className="w-5 h-5 text-neon-green" />
          <h2 className="text-lg font-semibold">Live Console</h2>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={clearLogs}
            className="p-2 hover:bg-dark-card rounded-lg transition-colors"
            title="Clear logs"
          >
            <Trash2 className="w-4 h-4 text-gray-400 hover:text-neon-red" />
          </button>
          <button
            onClick={exportLogs}
            className="p-2 hover:bg-dark-card rounded-lg transition-colors"
            title="Export logs"
          >
            <Download className="w-4 h-4 text-gray-400 hover:text-neon-blue" />
          </button>
        </div>
      </div>

      {/* Console Content */}
      <div 
        ref={consoleRef}
        className="flex-1 p-4 bg-black/30 font-mono text-sm overflow-y-auto space-y-1 scrollbar-thin scrollbar-thumb-dark-border scrollbar-track-transparent"
        style={{ maxHeight: '500px' }}
      >
        {logs.length === 0 ? (
          <div className="text-gray-500 text-center py-8">
            Waiting for system logs...
          </div>
        ) : (
          logs.map((log, index) => (
            <div 
              key={index}
              className="flex items-start space-x-3 py-1 hover:bg-dark-card/30 px-2 rounded transition-colors"
            >
              <span className="text-gray-500 flex-shrink-0">[{log.time}]</span>
              <span className={`flex-shrink-0 ${getLogColor(log.type)}`}>
                {getLogIcon(log.type)}
              </span>
              <span className={getLogColor(log.type)}>{log.message}</span>
            </div>
          ))
        )}
      </div>

      {/* Footer */}
      <div className="px-6 py-3 border-t border-dark-border bg-black/20">
        <div className="flex items-center justify-between text-xs text-gray-500">
          <span>{logs.length} log entries</span>
          <div className="flex items-center space-x-2">
            <div className="w-2 h-2 bg-neon-green rounded-full animate-pulse"></div>
            <span>Live</span>
          </div>
        </div>
      </div>
    </div>
  )
}

export default TerminalConsole
