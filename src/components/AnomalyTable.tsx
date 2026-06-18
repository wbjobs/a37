import { useRef, useEffect } from 'react'
import { useSensorStore } from '@/store/useSensorStore'

const SENSOR_COLORS: Record<string, string> = {
  vibration: '#00e5a0',
  temperature: '#f59e0b',
  current: '#3b82f6',
}

const SENSOR_LABELS: Record<string, string> = {
  vibration: '振动',
  temperature: '温度',
  current: '电流',
}

export default function AnomalyTable() {
  const { anomalies } = useSensorStore()
  const bottomRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [anomalies.length])

  return (
    <div className="rounded-xl bg-[#111827] border border-[#1e293b] flex flex-col h-full">
      <div className="px-4 py-3 border-b border-[#1e293b] flex items-center gap-2">
        <span className="text-sm font-medium text-gray-300 font-sans">异常告警</span>
        <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-[rgba(255,71,87,0.15)] text-[#ff4757]">
          {anomalies.length}
        </span>
      </div>
      <div className="overflow-y-auto flex-1 max-h-[600px]" style={{ scrollbarWidth: 'thin' }}>
        {anomalies.length === 0 ? (
          <div className="flex items-center justify-center h-32 text-gray-500 text-sm font-sans">
            暂无异常
          </div>
        ) : (
          <>
            <table className="w-full text-sm">
              <thead className="sticky top-0 bg-[#111827] z-10">
                <tr className="text-gray-500 text-xs font-sans">
                  <th className="text-left px-4 py-2 font-medium">时间</th>
                  <th className="text-left px-4 py-2 font-medium">传感器</th>
                  <th className="text-right px-4 py-2 font-medium">误差值</th>
                  <th className="text-right px-4 py-2 font-medium">阈值</th>
                  <th className="text-left px-4 py-2 font-medium">描述</th>
                </tr>
              </thead>
              <tbody>
                {anomalies.map((a, i) => (
                  <tr
                    key={`${a.timestamp}-${i}`}
                    className="border-l-2 border-l-[#ff4757] border-b border-b-[#1e293b] hover:bg-[rgba(255,71,87,0.05)] transition-colors"
                  >
                    <td className="px-4 py-2 font-mono text-gray-300 text-xs">
                      {new Date(a.timestamp).toLocaleTimeString('zh-CN')}
                    </td>
                    <td className="px-4 py-2">
                      <span
                        className="text-xs font-mono px-2 py-0.5 rounded"
                        style={{
                          backgroundColor: `${SENSOR_COLORS[a.sensor]}20`,
                          color: SENSOR_COLORS[a.sensor],
                        }}
                      >
                        {SENSOR_LABELS[a.sensor]}
                      </span>
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-[#ff4757] text-xs">
                      {a.error.toFixed(4)}
                    </td>
                    <td className="px-4 py-2 text-right font-mono text-gray-400 text-xs">
                      {a.threshold.toFixed(4)}
                    </td>
                    <td className="px-4 py-2 text-gray-300 text-xs font-sans">
                      {a.description}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            <div ref={bottomRef} />
          </>
        )}
      </div>
    </div>
  )
}
