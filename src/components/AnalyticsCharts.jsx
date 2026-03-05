import React, { useState, useEffect } from 'react'
import { 
  LineChart, Line, AreaChart, Area, ScatterChart, Scatter,
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend 
} from 'recharts'
import { TrendingUp } from 'lucide-react'
import { api } from '../services/api'

const AnalyticsCharts = () => {
  const [timeSeriesData, setTimeSeriesData] = useState([])

  useEffect(() => {
    // Fetch initial historical data
    fetchHistoricalData()

    // Update data periodically
    const interval = setInterval(() => {
      fetchHistoricalData()
    }, 5000)

    return () => clearInterval(interval)
  }, [])

  const fetchHistoricalData = async () => {
    try {
      const response = await api.getHistory(50)
      if (response.data && response.data.length > 0) {
        const formattedData = response.data.map(item => ({
          time: new Date(item.timestamp).toLocaleTimeString(),
          people: item.count,
          density: parseFloat(item.density),
          fps: item.fps,
        }))
        setTimeSeriesData(formattedData)
      }
    } catch (error) {
      console.error('Failed to fetch historical data:', error)
    }
  }

  const scatterData = timeSeriesData.map(d => ({
    count: d.people,
    density: parseFloat(d.density)
  }))

  const CustomTooltip = ({ active, payload, label }) => {
    if (active && payload && payload.length) {
      return (
        <div className="glass-effect p-3 rounded-lg border border-dark-border">
          <p className="text-sm text-gray-400 mb-1">{label}</p>
          {payload.map((entry, index) => (
            <p key={index} className="text-sm" style={{ color: entry.color }}>
              {entry.name}: {entry.value}
            </p>
          ))}
        </div>
      )
    }
    return null
  }

  return (
    <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
      {/* People Count Chart */}
      <div className="glass-effect rounded-xl border border-dark-border p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <TrendingUp className="w-5 h-5 text-neon-blue" />
            <h3 className="text-lg font-semibold">People Count vs Time</h3>
          </div>
          <div className="px-3 py-1 bg-neon-blue/10 text-neon-blue text-xs rounded-full border border-neon-blue/30">
            Real-time
          </div>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <AreaChart data={timeSeriesData}>
            <defs>
              <linearGradient id="colorPeople" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3}/>
                <stop offset="95%" stopColor="#3b82f6" stopOpacity={0}/>
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis 
              dataKey="time" 
              stroke="#64748b" 
              style={{ fontSize: '12px' }}
            />
            <YAxis 
              stroke="#64748b" 
              style={{ fontSize: '12px' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Area 
              type="monotone" 
              dataKey="people" 
              stroke="#3b82f6" 
              strokeWidth={2}
              fillOpacity={1} 
              fill="url(#colorPeople)" 
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {/* Density Chart */}
      <div className="glass-effect rounded-xl border border-dark-border p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <TrendingUp className="w-5 h-5 text-neon-orange" />
            <h3 className="text-lg font-semibold">Density vs Time</h3>
          </div>
          <div className="px-3 py-1 bg-neon-orange/10 text-neon-orange text-xs rounded-full border border-neon-orange/30">
            Live
          </div>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={timeSeriesData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis 
              dataKey="time" 
              stroke="#64748b" 
              style={{ fontSize: '12px' }}
            />
            <YAxis 
              stroke="#64748b" 
              style={{ fontSize: '12px' }}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line 
              type="monotone" 
              dataKey="density" 
              stroke="#f59e0b" 
              strokeWidth={3}
              dot={{ fill: '#f59e0b', r: 4 }}
              activeDot={{ r: 6 }}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* FPS Chart */}
      <div className="glass-effect rounded-xl border border-dark-border p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <TrendingUp className="w-5 h-5 text-neon-green" />
            <h3 className="text-lg font-semibold">FPS Performance</h3>
          </div>
          <div className="px-3 py-1 bg-neon-green/10 text-neon-green text-xs rounded-full border border-neon-green/30">
            Monitoring
          </div>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <LineChart data={timeSeriesData}>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis 
              dataKey="time" 
              stroke="#64748b" 
              style={{ fontSize: '12px' }}
            />
            <YAxis 
              stroke="#64748b" 
              style={{ fontSize: '12px' }}
              domain={[0, 60]}
            />
            <Tooltip content={<CustomTooltip />} />
            <Line 
              type="monotone" 
              dataKey="fps" 
              stroke="#22c55e" 
              strokeWidth={2}
              dot={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Scatter Plot */}
      <div className="glass-effect rounded-xl border border-dark-border p-6">
        <div className="flex items-center justify-between mb-6">
          <div className="flex items-center space-x-3">
            <TrendingUp className="w-5 h-5 text-neon-purple" />
            <h3 className="text-lg font-semibold">Count vs Density</h3>
          </div>
          <div className="px-3 py-1 bg-neon-purple/10 text-neon-purple text-xs rounded-full border border-neon-purple/30">
            Correlation
          </div>
        </div>
        <ResponsiveContainer width="100%" height={250}>
          <ScatterChart>
            <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
            <XAxis 
              type="number" 
              dataKey="count" 
              name="People Count" 
              stroke="#64748b"
              style={{ fontSize: '12px' }}
            />
            <YAxis 
              type="number" 
              dataKey="density" 
              name="Density" 
              stroke="#64748b"
              style={{ fontSize: '12px' }}
            />
            <Tooltip 
              cursor={{ strokeDasharray: '3 3' }}
              content={<CustomTooltip />}
            />
            <Scatter 
              name="Data Points" 
              data={scatterData} 
              fill="#a855f7"
              opacity={0.6}
            />
          </ScatterChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}

export default AnalyticsCharts
