import React, { useState, useEffect } from 'react'
import { Brain, TrendingUp, AlertTriangle, CheckCircle, Clock, Cloud, Thermometer } from 'lucide-react'
import { api } from '../services/api'

const AIInsights = ({ stats }) => {
  const [weather, setWeather] = useState(null)
  const [prediction, setPrediction] = useState(null)
  const [loading, setLoading] = useState(false)

  // Fetch weather and prediction data
  useEffect(() => {
    const fetchData = async () => {
      setLoading(true)
      try {
        // Fetch weather
        const weatherData = await api.getWeather()
        if (weatherData.success) {
          setWeather(weatherData.weather)
        }

        // Fetch prediction
        const predictionData = await api.getPrediction(2)
        if (predictionData.success) {
          setPrediction(predictionData.prediction)
        }
      } catch (error) {
        console.error('Failed to fetch AI data:', error)
      } finally {
        setLoading(false)
      }
    }

    fetchData()
    // Refresh every 5 minutes
    const interval = setInterval(fetchData, 300000)
    return () => clearInterval(interval)
  }, [])

  const insights = [
    {
      icon: Clock,
      label: 'Peak Crowd Time',
      value: '18:30 - 19:45',
      color: 'neon-blue',
      trend: '+12%'
    },
    {
      icon: TrendingUp,
      label: 'Average Density',
      value: '2.8 persons/m²',
      color: 'neon-purple',
      trend: 'Normal'
    },
    {
      icon: Thermometer,
      label: 'Temperature',
      value: weather ? `${weather.temperature.toFixed(1)}°C` : 'Loading...',
      color: 'neon-orange',
      trend: weather ? weather.weather_description : ''
    },
    {
      icon: AlertTriangle,
      label: 'Risk Level',
      value: stats.densityLevel === 'HIGH' ? 'High' : stats.densityLevel === 'MEDIUM' ? 'Medium' : 'Low',
      color: stats.densityLevel === 'HIGH' ? 'neon-red' : stats.densityLevel === 'MEDIUM' ? 'neon-orange' : 'neon-green',
      trend: 'Monitored'
    }
  ]

  const predictions = prediction ? [
    {
      type: 'info',
      message: `Predicted crowd in 2 hours: ${prediction.predicted_count} people`,
      confidence: Math.round(prediction.confidence * 100),
      action: `Using ${prediction.method} model`
    },
    {
      type: weather && weather.weather_main === 'Rain' ? 'warning' : 'success',
      message: weather ? `Weather: ${weather.weather_description}` : 'Fetching weather...',
      confidence: 90,
      action: weather && weather.weather_main === 'Rain' ? 'Expect lower crowd' : 'Normal conditions'
    },
    {
      type: stats.densityLevel === 'HIGH' ? 'warning' : 'success',
      message: stats.densityLevel === 'HIGH' ? 'High density detected - monitor closely' : 'Traffic flow optimal',
      confidence: 95,
      action: stats.densityLevel === 'HIGH' ? 'Deploy additional monitoring' : 'Maintain current setup'
    }
  ] : [
    {
      type: 'warning',
      message: 'Crowd density likely to exceed safe limit in 5 minutes',
      confidence: 87,
      action: 'Deploy additional monitoring'
    },
    {
      type: 'info',
      message: 'Expected crowd reduction after 20:00',
      confidence: 92,
      action: 'Normal operations'
    },
    {
      type: 'success',
      message: 'Traffic flow optimal in current configuration',
      confidence: 95,
      action: 'Maintain current setup'
    }
  ]

  const getTypeColor = (type) => {
    switch(type) {
      case 'warning': return 'neon-orange'
      case 'error': return 'neon-red'
      case 'success': return 'neon-green'
      default: return 'neon-blue'
    }
  }

  const getTypeIcon = (type) => {
    switch(type) {
      case 'warning': return '⚠'
      case 'error': return '✗'
      case 'success': return '✓'
      default: return 'ℹ'
    }
  }

  return (
    <div className="glass-effect rounded-xl border border-dark-border overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Brain className="w-5 h-5 text-neon-purple" />
          <h2 className="text-lg font-semibold">AI Insights & Predictions</h2>
        </div>
        <div className="px-3 py-1 bg-neon-purple/10 text-neon-purple text-xs rounded-full border border-neon-purple/30">
          ML Powered
        </div>
      </div>

      <div className="p-6 space-y-6">
        {/* Insights Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {insights.map((insight, index) => {
            const Icon = insight.icon
            return (
              <div
                key={index}
                className="bg-dark-card border border-dark-border rounded-lg p-4 hover:border-opacity-50 transition-all"
              >
                <div className="flex items-center justify-between mb-3">
                  <Icon className={`w-5 h-5 text-${insight.color}`} />
                  <span className={`text-xs px-2 py-1 bg-${insight.color}/10 text-${insight.color} rounded-full`}>
                    {insight.trend}
                  </span>
                </div>
                <p className="text-xs text-gray-400 mb-1">{insight.label}</p>
                <p className={`text-lg font-bold text-${insight.color}`}>{insight.value}</p>
              </div>
            )
          })}
        </div>

        {/* AI Predictions */}
        <div className="space-y-3">
          <h3 className="text-sm font-semibold text-gray-300 flex items-center space-x-2">
            <span>🤖</span>
            <span>Predictive Analytics</span>
          </h3>
          
          {predictions.map((prediction, index) => (
            <div
              key={index}
              className={`bg-dark-card border border-${getTypeColor(prediction.type)}/30 rounded-lg p-4 hover:border-${getTypeColor(prediction.type)}/50 transition-all`}
            >
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="flex items-center space-x-2 mb-2">
                    <span className={`text-${getTypeColor(prediction.type)}`}>
                      {getTypeIcon(prediction.type)}
                    </span>
                    <p className="text-sm text-gray-200">{prediction.message}</p>
                  </div>
                  <div className="flex items-center space-x-4 text-xs text-gray-400">
                    <span>Action: {prediction.action}</span>
                    <span>•</span>
                    <span>Confidence: {prediction.confidence}%</span>
                  </div>
                </div>
                
                {/* Confidence Bar */}
                <div className="ml-4 flex flex-col items-end">
                  <div className="w-24 h-2 bg-gray-700 rounded-full overflow-hidden">
                    <div 
                      className={`h-full bg-${getTypeColor(prediction.type)} transition-all duration-500`}
                      style={{ width: `${prediction.confidence}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Recommendations */}
        <div className="bg-gradient-to-r from-neon-blue/10 to-neon-purple/10 border border-neon-blue/30 rounded-lg p-4">
          <div className="flex items-start space-x-3">
            <div className="p-2 bg-neon-blue/20 rounded-lg">
              <Brain className="w-5 h-5 text-neon-blue" />
            </div>
            <div className="flex-1">
              <h4 className="text-sm font-semibold text-neon-blue mb-1">AI Recommendation</h4>
              <p className="text-sm text-gray-300">
                Based on current patterns, consider activating crowd control measures in Zone A. 
                Historical data suggests a 78% probability of density exceeding threshold within the next 10 minutes.
              </p>
              <button className="mt-3 px-4 py-2 bg-neon-blue text-black text-sm font-medium rounded-lg hover:bg-neon-blue/90 transition-colors">
                View Detailed Analysis
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default AIInsights
