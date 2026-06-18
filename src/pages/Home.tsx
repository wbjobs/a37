import { useSensorStore } from '@/store/useSensorStore'
import { useWebSocket } from '@/hooks/useWebSocket'
import StatusBar from '@/components/StatusBar'
import SensorChart from '@/components/SensorChart'
import ErrorChart from '@/components/ErrorChart'
import AnomalyTable from '@/components/AnomalyTable'

export default function Home() {
  useWebSocket()
  const { readings, errors, anomalyTimestamps } = useSensorStore()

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

  return (
    <div className="min-h-screen bg-[#0a0e17] text-white">
      <div className="max-w-[1600px] mx-auto px-4 py-4 flex flex-col gap-4">
        <h1 className="text-xl font-semibold font-sans tracking-wide text-gray-100">
          工业传感器异常检测看板
        </h1>

        <StatusBar />

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 flex-1">
          <div className="lg:col-span-2 flex flex-col gap-4">
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[220px]">
              <SensorChart
                title="振动 (Vibration)"
                data={vibrationData}
                color="#00e5a0"
                unit=" mm/s"
              />
            </div>
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[220px]">
              <SensorChart
                title="温度 (Temperature)"
                data={temperatureData}
                color="#f59e0b"
                unit=" °C"
              />
            </div>
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[220px]">
              <SensorChart
                title="电流 (Current)"
                data={currentData}
                color="#3b82f6"
                unit=" A"
              />
            </div>
            <div className="rounded-xl bg-[#111827] border border-[#1e293b] p-2 h-[220px]">
              <ErrorChart />
            </div>
          </div>

          <div className="lg:col-span-1">
            <AnomalyTable />
          </div>
        </div>
      </div>
    </div>
  )
}
