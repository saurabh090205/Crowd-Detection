const API_URL = 'http://localhost:8000/api'

export const api = {
  // Start detection
  async startDetection(config = {}) {
    const response = await fetch(`${API_URL}/start`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    })
    return response.json()
  },

  // Stop detection
  async stopDetection() {
    const response = await fetch(`${API_URL}/stop`, {
      method: 'POST'
    })
    return response.json()
  },

  // Get current status
  async getStatus() {
    const response = await fetch(`${API_URL}/status`)
    return response.json()
  },

  // Get current stats
  async getStats() {
    const response = await fetch(`${API_URL}/stats`)
    return response.json()
  },

  // Get historical data
  async getHistory(limit = 100) {
    const response = await fetch(`${API_URL}/history?limit=${limit}`)
    return response.json()
  },

  // Get analytics
  async getAnalytics() {
    const response = await fetch(`${API_URL}/analytics`)
    return response.json()
  },

  // Update configuration
  async updateConfig(config) {
    const response = await fetch(`${API_URL}/config`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(config)
    })
    return response.json()
  },

  // Clear data
  async clearData() {
    const response = await fetch(`${API_URL}/data`, {
      method: 'DELETE'
    })
    return response.json()
  },

  // Export data
  async exportData() {
    const response = await fetch(`${API_URL}/export`)
    return response.json()
  },

  // ==================== PHASE 1 & 2: NEW ENDPOINTS ====================

  // Get current weather
  async getWeather(city = null, lat = 0, lon = 0) {
    const params = new URLSearchParams()
    if (city) params.append('city', city)
    if (lat) params.append('lat', lat)
    if (lon) params.append('lon', lon)
    
    const response = await fetch(`${API_URL}/weather?${params}`)
    return response.json()
  },

  // Get crowd prediction
  async getPrediction(hoursAhead = 2) {
    const response = await fetch(`${API_URL}/prediction?hours_ahead=${hoursAhead}`)
    return response.json()
  },

  // Get all grid zones
  async getZones() {
    const response = await fetch(`${API_URL}/zones`)
    return response.json()
  },

  // Get zone statistics
  async getZoneStats() {
    const response = await fetch(`${API_URL}/zones/stats`)
    return response.json()
  },

  // Update zone capacity
  async updateZoneCapacity(zoneId, capacity) {
    const response = await fetch(`${API_URL}/zones/${zoneId}/capacity?capacity=${capacity}`, {
      method: 'POST'
    })
    return response.json()
  },

  // Toggle grid/heatmap display
  async toggleGrid(showGrid = null, showHeatmap = null) {
    const params = new URLSearchParams()
    if (showGrid !== null) params.append('show_grid', showGrid)
    if (showHeatmap !== null) params.append('show_heatmap', showHeatmap)
    
    const response = await fetch(`${API_URL}/grid/toggle?${params}`, {
      method: 'POST'
    })
    return response.json()
  },

  // Train ML model
  async trainModel() {
    const response = await fetch(`${API_URL}/train`, {
      method: 'POST'
    })
    return response.json()
  },

  // Get database statistics
  async getDatabaseStats() {
    const response = await fetch(`${API_URL}/database/stats`)
    return response.json()
  }
}
