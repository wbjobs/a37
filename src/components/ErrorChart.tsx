import { useRef, useEffect } from 'react'
import * as echarts from 'echarts'
import { useSensorStore } from '@/store/useSensorStore'

export default function ErrorChart() {
  const chartRef = useRef<HTMLDivElement>(null)
  const instanceRef = useRef<echarts.ECharts | null>(null)
  const { errors, dynamicThreshold, readings } = useSensorStore()

  useEffect(() => {
    if (!chartRef.current) return
    instanceRef.current = echarts.init(chartRef.current, 'dark')
    return () => {
      instanceRef.current?.dispose()
    }
  }, [])

  useEffect(() => {
    if (!instanceRef.current || errors.length === 0) return

    const avgErrors = errors.map(
      (e) => (e.vibration + e.temperature + e.current) / 3
    )
    const timeLabels = readings.slice(-errors.length).map((r) => {
      const d = new Date(r.timestamp)
      return `${d.getHours().toString().padStart(2, '0')}:${d.getMinutes().toString().padStart(2, '0')}:${d.getSeconds().toString().padStart(2, '0')}`
    })
    const thresholdLine = new Array(avgErrors.length).fill(dynamicThreshold)

    const aboveThreshold: (number | null)[] = avgErrors.map((v) =>
      v >= dynamicThreshold ? v : null
    )

    instanceRef.current.setOption({
      backgroundColor: 'transparent',
      title: {
        text: '重构误差 & 动态阈值',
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
        },
      },
      series: [
        {
          type: 'line',
          name: '平均误差',
          data: avgErrors,
          smooth: true,
          symbol: 'none',
          lineStyle: {
            color: '#f59e0b',
            width: 2,
            shadowBlur: 6,
            shadowColor: '#f59e0b',
          },
          areaStyle: {
            color: new echarts.graphic.LinearGradient(0, 0, 0, 1, [
              { offset: 0, color: 'rgba(245,158,11,0.15)' },
              { offset: 1, color: 'rgba(0,0,0,0)' },
            ]),
          },
        },
        {
          type: 'line',
          name: '超阈值区域',
          data: aboveThreshold,
          smooth: true,
          symbol: 'none',
          lineStyle: {
            color: '#ff4757',
            width: 0,
          },
          areaStyle: {
            color: 'rgba(255,71,87,0.25)',
          },
        },
        {
          type: 'line',
          name: '动态阈值',
          data: thresholdLine,
          smooth: false,
          symbol: 'none',
          lineStyle: {
            color: '#ff4757',
            width: 1.5,
            type: 'dashed',
          },
        },
      ],
    })
  }, [errors, dynamicThreshold, readings])

  useEffect(() => {
    const handleResize = () => instanceRef.current?.resize()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [])

  return <div ref={chartRef} className="w-full h-full min-h-[200px]" />
}
