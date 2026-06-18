import { useRef, useEffect, useMemo } from 'react'
import * as echarts from 'echarts'

interface SensorChartProps {
  title: string
  data: {
    timestamps: number[]
    values: number[]
    anomalyIndices: number[]
  }
  color: string
  unit: string
}

function hexToRgba(hex: string, alpha: number): string {
  const r = parseInt(hex.slice(1, 3), 16)
  const g = parseInt(hex.slice(3, 5), 16)
  const b = parseInt(hex.slice(5, 7), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

export default function SensorChart({ title, data, color, unit }: SensorChartProps) {
  const chartRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!chartRef.current) return
    instanceRef.current = echarts.init(chartRef.current, 'dark')
    return () => {
      instanceRef.current?.dispose()
    }
  }, [])

  useEffect(() => {
    if (!instanceRef.current) return

    const timeLabels = data.timestamps.map((t) => {
      const d = new Date(t)
      return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`
    })

    const anomalyData = data.anomalyIndices.map((i) => [i, data.values[i]])

    instanceRef.current.setOption({
      backgroundColor: 'transparent',
      title: {
        text: title,
        left: 12,
        top: 8,
        textStyle: {
          color: '#9ca3af',
          fontSize: 13,
          fontFamily: 'DM Sans',
          fontWeight: 500,
        },
      },
      grid: {
        left: 60,
        right: 20,
        top: 45,
        bottom: 28,
      },
      tooltip: {
        trigger: 'axis',
        backgroundColor: '#1e293b',
        borderColor: '#334155',
        textStyle: { color: '#e2e8f0', fontFamily: 'JetBrains Mono', fontSize: 12 },
      },
      xAxis: {
        type: 'category',
        data: timeLabels,
        axisLine: { lineStyle: { color: '#1e293b' } },
        axisTick: { show: false },
        axisLabel: {
          color: '#6b7280',
          fontSize: 10,
          fontFamily: 'JetBrains Mono',
          interval: Math.max(Math.floor(timeLabels.length / 6), 0),
        },
      },
      yAxis: {
        type: 'value',
        axisLine: { show: false },
        axisTick: { show: false },
        splitLine: { lineStyle: { color: '#1e293b' } },
        axisLabel: {
          color: '#6b7280',
          fontSize: 10,
          fontFamily: 'JetBrains Mono',
          formatter: `{value}${unit}`,
        },
      },
      series: [
        {
          type: 'line',
          data: data.values,
          smooth: true,
          symbol: 'none',
          lineStyle: {
            color,
            width: 2,
            shadowBlur: 8,
            shadowColor: color,
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: hexToRgba(color, 0.25) },
              { offset: 1, color: 'rgba(0,0,0,0)' },
            ]),
          },
        },
        {
          type: 'scatter',
          data: anomalyData,
          symbolSize: 8,
          itemStyle: {
            color: '#ff4757',
            shadowBlur: 10,
            shadowColor: '#ff4757',
          },
          z: 10,
        },
      ],
    })
  }, [data, color, unit, title])

  useEffect(() => {
    const handleResize = () => instanceRef.current?.resize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return <div ref={chartRef} className="w-full h-full min-h-[200px]" />
}
