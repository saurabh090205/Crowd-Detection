import React from 'react'
import { Grid3x3, Users, TrendingUp, AlertCircle } from 'lucide-react'

const ZoneMonitor = ({ zoneStats }) => {
  // Check if we have zone data
  const hasZones = zoneStats && Object.keys(zoneStats).length > 0

  if (!hasZones) {
    return (
      <div className="glass-effect rounded-xl border border-dark-border p-6">
        <div className="flex items-center space-x-3 mb-4">
          <Grid3x3 className="w-5 h-5 text-neon-blue" />
          <h2 className="text-lg font-semibold">Zone Monitor</h2>
          <span className="px-2 py-1 bg-gray-700 text-gray-400 text-xs rounded-full">
            Inactive
          </span>
        </div>
        <div className="text-center py-8 text-gray-500">
          <Grid3x3 className="w-12 h-12 mx-auto mb-3 opacity-50" />
          <p>Start detection to see zone statistics</p>
        </div>
      </div>
    )
  }

  // Get density color
  const getDensityColor = (occupancyRate) => {
    if (occupancyRate > 80) return 'neon-red'
    if (occupancyRate > 50) return 'neon-orange'
    return 'neon-green'
  }

  // Get density level
  const getDensityLevel = (occupancyRate) => {
    if (occupancyRate > 80) return 'HIGH'
    if (occupancyRate > 50) return 'MEDIUM'
    return 'LOW'
  }

  return (
    <div className="glass-effect rounded-xl border border-dark-border overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-dark-border flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <Grid3x3 className="w-5 h-5 text-neon-blue" />
          <h2 className="text-lg font-semibold">Zone Monitor</h2>
          <span className="px-2 py-1 bg-neon-blue/10 text-neon-blue text-xs rounded-full border border-neon-blue/30">
            {Object.keys(zoneStats).length} Zones
          </span>
        </div>
        <div className="text-sm text-gray-400">
          Real-time Grid Analysis
        </div>
      </div>

      {/* Zone Grid */}
      <div className="p-6">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Object.entries(zoneStats).map(([zoneId, data]) => {
            const densityColor = getDensityColor(data.occupancy_rate)
            const densityLevel = getDensityLevel(data.occupancy_rate)

            return (
              <div
                key={zoneId}
                className={`bg-dark-card border-2 border-${densityColor}/30 rounded-lg p-4 hover:border-${densityColor}/50 transition-all`}
              >
                {/* Zone Header */}
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center space-x-2">
                    <div className={`w-3 h-3 rounded-full bg-${densityColor} ${
                      densityLevel === 'HIGH' ? 'animate-pulse' : ''
                    }`}></div>
                    <h3 className="font-semibold text-sm">{data.zone_name}</h3>
                  </div>
                  <span className={`text-xs px-2 py-1 rounded-full bg-${densityColor}/10 text-${densityColor} border border-${densityColor}/30`}>
                    {densityLevel}
                  </span>
                </div>

                {/* Zone Stats */}
                <div className="space-y-2">
                  {/* People Count */}
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2 text-gray-400">
                      <Users className="w-4 h-4" />
                      <span>People:</span>
                    </div>
                    <span className="font-bold text-white">
                      {data.count} / {data.max_capacity}
                    </span>
                  </div>

                  {/* Occupancy Rate */}
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2 text-gray-400">
                      <TrendingUp className="w-4 h-4" />
                      <span>Occupancy:</span>
                    </div>
                    <span className={`font-bold text-${densityColor}`}>
                      {data.occupancy_rate.toFixed(1)}%
                    </span>
                  </div>

                  {/* Density */}
                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center space-x-2 text-gray-400">
                      <AlertCircle className="w-4 h-4" />
                      <span>Density:</span>
                    </div>
                    <span className="font-bold text-gray-300">
                      {data.density.toFixed(2)}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mt-3">
                    <div className="w-full h-2 bg-gray-700 rounded-full overflow-hidden">
                      <div
                        className={`h-full bg-${densityColor} transition-all duration-500`}
                        style={{ width: `${Math.min(data.occupancy_rate, 100)}%` }}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )
          })}
        </div>

        {/* Summary Stats */}
        <div className="mt-6 grid grid-cols-3 gap-4">
          <div className="bg-dark-card border border-dark-border rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-neon-green">
              {Object.values(zoneStats).reduce((sum, zone) => sum + zone.count, 0)}
            </div>
            <div className="text-xs text-gray-400 mt-1">Total People</div>
          </div>
          <div className="bg-dark-card border border-dark-border rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-neon-blue">
              {(Object.values(zoneStats).reduce((sum, zone) => sum + zone.occupancy_rate, 0) / 
                Object.keys(zoneStats).length).toFixed(1)}%
            </div>
            <div className="text-xs text-gray-400 mt-1">Avg Occupancy</div>
          </div>
          <div className="bg-dark-card border border-dark-border rounded-lg p-4 text-center">
            <div className="text-2xl font-bold text-neon-orange">
              {Object.values(zoneStats).filter(zone => zone.occupancy_rate > 80).length}
            </div>
            <div className="text-xs text-gray-400 mt-1">High Density Zones</div>
          </div>
        </div>
      </div>
    </div>
  )
}

export default ZoneMonitor
