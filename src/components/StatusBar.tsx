import { Wifi, WifiOff, Activity, Thermometer, Zap, AlertTriangle } from 'lucide-react'
import { useSensorStore } from '@/store/useSensorStore'

export default function StatusBar() {
  const { connected, readings, anomalies, modelStatus } = useSensorStore()
  const latest = readings[readings.length - 1]

  return (
    <div className="flex items-center gap-6 rounded-xl bg-[#111827] border border-[#1e293b] px-6 py-3">
      <div className="flex items-center gap-2">
        {connected ? (
          <Wifi className="w-4 h-4 text-[#00e5a0]" />
        ) : (
          <WifiOff className="w-4 h-4 text-[#ff4757]" />
        )}
        <span
          className="text-xs font-medium font-mono"
          style={{ color: connected ? '#00e5a0' : '#ff4757' }}
        >
          {connected ? '已连接' : '已断开'}
        </span>
      </div>

      <div className="w-px h-6 bg-[#1e293b]" />

      <div className="flex items-center gap-2">
        <Activity className="w-4 h-4 text-[#00e5a0]" />
        <span className="text-xs text-gray-400 font-sans">振动</span>
        <span className="text-sm font-mono text-white">
          {latest ? latest.vibration.toFixed(2) : '--'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Thermometer className="w-4 h-4 text-[#f59e0b]" />
        <span className="text-xs text-gray-400 font-sans">温度</span>
        <span className="text-sm font-mono text-white">
          {latest ? latest.temperature.toFixed(1) : '--'}
        </span>
      </div>

      <div className="flex items-center gap-2">
        <Zap className="w-4 h-4 text-[#3b82f6]" />
        <span className="text-xs text-gray-400 font-sans">电流</span>
        <span className="text-sm font-mono text-white">
          {latest ? latest.current.toFixed(2) : '--'}
        </span>
      </div>

      <div className="w-px h-6 bg-[#1e293b]" />

      <div className="flex items-center gap-2">
        <AlertTriangle className="w-4 h-4 text-[#ff4757]" />
        <span className="text-xs text-gray-400 font-sans">异常</span>
        <span
          className="text-sm font-mono font-bold px-2 py-0.5 rounded-full"
          style={{
            backgroundColor: anomalies.length > 0 ? 'rgba(255,71,87,0.2)' : 'rgba(0,229,160,0.15)',
            color: anomalies.length > 0 ? '#ff4757' : '#00e5a0',
          }}
        >
          {anomalies.length}
        </span>
      </div>

      <div className="ml-auto flex items-center gap-2">
        <span className="text-xs text-gray-400 font-sans">模型状态</span>
        <span
          className="text-xs font-mono"
          style={{
            color: modelStatus === '已加载' ? '#00e5a0' : modelStatus === '训练中' ? '#f59e0b' : '#ff4757',
          }}
        >
          {modelStatus}
        </span>
      </div>
    </div>
  )
}
