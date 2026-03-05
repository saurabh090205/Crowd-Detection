import React, { useEffect, useState } from 'react'
import { Users, UserCheck, Activity, Zap } from 'lucide-react'

const AnimatedNumber = ({ value, duration = 1000 }) => {
  const [displayValue, setDisplayValue] = useState(0)

  useEffect(() => {
    const startTime = Date.now()
    const startValue = displayValue
    const diff = value - startValue

    const animate = () => {
      const now = Date.now()
      const progress = Math.min((now - startTime) / duration, 1)
      const easeOutQuad = progress * (2 - progress)
      const current = startValue + diff * easeOutQuad

      setDisplayValue(current)

      if (progress < 1) {
        requestAnimationFrame(animate)
      }
    }

    animate()
  }, [value])

  return <>{Math.round(displayValue)}</>
}

const StatsCards = ({ stats }) => {
  const getDensityColor = (level) => {
    switch(level) {
      case 'LOW': return 'text-neon-green'
      case 'MEDIUM': return 'text-neon-orange'
      case 'HIGH': return 'text-neon-red'
      default: return 'text-gray-400'
    }
  }

  const cards = [
    {
      icon: Users,
      label: 'Visible People',
      value: stats.visiblePeople,
      color: 'neon-blue',
      bgGlow: 'bg-neon-blue/10'
    },
    {
      icon: UserCheck,
      label: 'Total Unique Persons',
      value: stats.totalTracked,
      color: 'neon-purple',
      bgGlow: 'bg-neon-purple/10'
    },
    {
      icon: Activity,
      label: 'Density Level',
      value: stats.density.toFixed(2),
      suffix: stats.densityLevel,
      color: stats.densityLevel === 'LOW' ? 'neon-green' : stats.densityLevel === 'MEDIUM' ? 'neon-orange' : 'neon-red',
      bgGlow: stats.densityLevel === 'LOW' ? 'bg-neon-green/10' : stats.densityLevel === 'MEDIUM' ? 'bg-neon-orange/10' : 'bg-neon-red/10'
    },
    {
      icon: Zap,
      label: 'FPS Performance',
      value: stats.fps,
      color: 'neon-green',
      bgGlow: 'bg-neon-green/10'
    }
  ]

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-6">
      {cards.map((card, index) => {
        const Icon = card.icon
        return (
          <div
            key={index}
            className="glass-effect rounded-xl p-6 border border-dark-border hover:border-opacity-50 transition-all duration-300 group hover:scale-105"
          >
            <div className="flex items-start justify-between mb-4">
              <div className={`p-3 rounded-lg ${card.bgGlow} border border-${card.color}/30`}>
                <Icon className={`w-6 h-6 text-${card.color}`} />
              </div>
              <div className={`w-2 h-2 rounded-full bg-${card.color} animate-pulse`}></div>
            </div>
            
            <div className="space-y-1">
              <p className="text-sm text-gray-400 font-medium">{card.label}</p>
              <div className="flex items-baseline space-x-2">
                <h3 className={`text-4xl font-bold text-${card.color}`}>
                  <AnimatedNumber value={card.value} />
                </h3>
                {card.suffix && (
                  <span className={`text-sm font-semibold ${getDensityColor(card.suffix)}`}>
                    {card.suffix}
                  </span>
                )}
              </div>
            </div>

            {/* Progress bar for FPS */}
            {card.label === 'FPS Performance' && (
              <div className="mt-4">
                <div className="w-full h-1.5 bg-gray-700 rounded-full overflow-hidden">
                  <div 
                    className={`h-full bg-gradient-to-r from-${card.color} to-neon-blue transition-all duration-500`}
                    style={{ width: `${(card.value / 60) * 100}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default StatsCards
