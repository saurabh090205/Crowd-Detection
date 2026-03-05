import { useEffect, useRef, useState } from 'react'

export const useWebSocket = (url, onMessage) => {
  const wsRef = useRef(null)
  const reconnectTimeoutRef = useRef(null)
  const [isConnected, setIsConnected] = useState(false)

  useEffect(() => {
    const connect = () => {
      try {
        const ws = new WebSocket(url)

        ws.onopen = () => {
          console.log('WebSocket connected')
          setIsConnected(true)
          if (onMessage) {
            onMessage({ type: 'connection', status: 'connected' })
          }
        }

        ws.onmessage = (event) => {
          const message = JSON.parse(event.data)
          if (onMessage) {
            onMessage(message)
          }
        }

        ws.onerror = (error) => {
          console.error('WebSocket error:', error)
          setIsConnected(false)
        }

        ws.onclose = () => {
          console.log('WebSocket disconnected')
          setIsConnected(false)
          wsRef.current = null

          // Reconnect after 3 seconds
          reconnectTimeoutRef.current = setTimeout(() => {
            connect()
          }, 3000)
        }

        wsRef.current = ws
      } catch (error) {
        console.error('Failed to connect WebSocket:', error)
        setIsConnected(false)
      }
    }

    connect()

    return () => {
      if (wsRef.current) {
        wsRef.current.close()
      }
      if (reconnectTimeoutRef.current) {
        clearTimeout(reconnectTimeoutRef.current)
      }
    }
  }, [url])

  const sendMessage = (message) => {
    if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(message))
    }
  }

  return { isConnected, sendMessage }
}
