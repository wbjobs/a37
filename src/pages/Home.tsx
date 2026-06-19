import { useSensorStore } from '@/store/useSensorStore'
import { useWebSocket } from '@/hooks/useWebSocket'
import StatusBar from '@/components/StatusBar'
import SensorChart from '@/components/SensorChart'
import ErrorChart from '@/components/ErrorChart'
import AnomalyTable from '@/components/AnomalyTable'
import CorrelationGraph from '@/components/CorrelationGraph'
import { GitBranch, AlertTriangle } from 'lucide-react'

export default function Home() {
  useWebSocket()
  const { readings, errors, anomalyTimestamps, graphData, latestPatternContext } = useSensorStore()

  const timestamps = readings.map((r) => r.timestamp)

  const vibrationData = {
    timestamps,
    values: readings.map((r) => r.vibration),
    anomalyIndices: readings
      .map((r, i) => (anomalyTimestamps.has(r.timestamp) ? i : -1))
      .filter((i) => i >= 0),
  }

  const temperatureData = {
    timestamps,
    values: readings.map((r) => r.temperature),
    anomalyIndices: readings
      .map((r, i) => (anomalyTimestamps.has(r.timestamp) ? i : -1))
      .filter((i) => i >= 0),
  }

  const currentData = {
    timestamps,
    values: readings.map((r) => r.current),
    anomalyIndices: readings
      .map((r, i) => (anomalyTimestamps.has(r.timestamp) ? i : -1))
      .filter((i) => i >= 0),
  }

  const sensorLabels: Record<string, string> = {
    vibration: '振动',
    temperature: '温度',
    current: '电流',
  }

  return (
    <div className="min-h-screen bg-[#0a0e17] text-white">
      <div className="max-w-[1800px] mx-auto px-4 py-4 flex flex-col gap-4">
        <h1 className="text-xl font-semibold font-sans tracking-wide text-gray-100">
          工业传感器异常检测看板
        </h1>

        <StatusBar />

        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4 flex-1">
          <div className="xl:col-span-2 flex flex-col gap-4">
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[210px]">
              <SensorChart
                title="振动 (Vibration)"
                data={vibrationData}
                color="#00e5a0"
                unit=" mm/s"
              />
            </div>
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[210px]">
              <SensorChart
                title="温度 (Temperature)"
                data={temperatureData}
                color="#f59e0b"
                unit=" °C"
              />
            </div>
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[210px]">
              <SensorChart
                title="电流 (Current)"
                data={currentData}
                color="#3b82f6"
                unit=" A"
              />
            </div>
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[210px]">
              <ErrorChart />
            </div>
          </div>

          <div className="xl:col-span-2 grid grid-cols-1 lg:grid-cols-2 xl:grid-cols-1 gap-4">
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-3 h-[380px] lg:h-[420px] xl:h-[430px] flex flex-col">
              <div className="flex items-center justify-between mb-2 px-1">
                <div className="flex items-center gap-2">
                  <GitBranch size={14} className="text-[#a855f7]" />
                  <span className="text-sm font-sans text-gray-200">故障传播链分析</span>
                </div>
                {latestPatternContext && latestPatternContext.sibling_sensors.length > 0 && (
                  <span className="text-[11px] text-[#a855f7] font-mono px-2 py-0.5 rounded bg-[#a855f7]/10 border border-[#a855f7]/30">
                    {latestPatternContext.sibling_sensors.length} 个兄弟传感器
                  </span>
                )}
              </div>
              <div className="flex-1 min-h-0">
                <CorrelationGraph graphData={graphData} />
              </div>
              {latestPatternContext && (
                <div className="mt-2 border-t border-[#1e293b] pt-2 px-1">
                  <div className="flex items-center gap-1.5 mb-1.5">
                    <AlertTriangle size={12} className="text-[#ff4757]" />
                    <span className="text-xs font-sans text-gray-400">
                      最近异常传播链
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {latestPatternContext.propagation_chain.map((s, idx) => (
                      <span key={`${s}-${idx}`} className="flex items-center gap-1.5">
                        <span
                          className="text-[11px] font-mono px-2 py-0.5 rounded"
                          style={{
                            backgroundColor:
                              s === 'vibration'
                                ? 'rgba(0,229,160,0.15)'
                                : s === 'temperature'
                                ? 'rgba(245,158,11,0.15)'
                                : 'rgba(59,130,246,0.15)',
                            color:
                              s === 'vibration'
                                ? '#00e5a0'
                                : s === 'temperature'
                                ? '#f59e0b'
                                : '#3b82f6',
                          }}
                        >
                          {sensorLabels[s] ?? s}
                        </span>
                        {idx < latestPatternContext.propagation_chain.length - 1 && (
                          <span className="text-gray-600 text-xs">→</span>
                        )}
                      </span>
                    ))}
                  </div>
                  {latestPatternContext.sibling_sensors.length > 0 && (
                    <div className="mt-2 space-y-1">
                      {latestPatternContext.sibling_sensors.slice(0, 3).map((sib, i) => (
                        <div key={i} className="flex items-center justify-between text-[11px] font-mono">
                          <span className="text-gray-400">
                            {sensorLabels[sib.sensor] ?? sib.sensor}
                            <span className="text-gray-600 mx-1">·</span>
                            <span className="text-gray-500">{sib.direction}</span>
                          </span>
                          <span
                            className={
                              sib.correlation >= 0.9
                                ? 'text-[#ff4757]'
                                : 'text-[#f59e0b]'
                            }
                          >
                            r = {sib.correlation.toFixed(3)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="rounded-xl bg-[#111827] border border-[#1e293b] xl:h-[calc(100%-446px)] min-h-[380px]">
              <AnomalyTable />
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}

