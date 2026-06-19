import { useRef, useEffect } from 'react'
import * as echarts from 'echarts'
import type { EChartsOption } from 'echarts'

interface CorrelationGraphProps {
  graphData: {
    nodes: any[]
    links: any[]
    categories: any[]
  } | null
}

export default function CorrelationGraph({ graphData }: CorrelationGraphProps) {
  const ref = useRef<HTMLDivElement>(null)
  const chartRef = useRef<echarts.ECharts | null>(null)

  useEffect(() => {
    if (!ref.current) return
    const chart = echarts.init(ref.current, undefined, { renderer: 'canvas' })
    chartRef.current = chart
    const handleResize = () => chart.resize()
    window.addEventListener('resize', handleResize)
    return () => {
      window.removeEventListener('resize', handleResize)
      chart.dispose()
    }
  }, [])

  useEffect(() => {
    const chart = chartRef.current
    if (!chart) return
    if (!graphData || !graphData.nodes || graphData.nodes.length === 0) {
      chart.setOption(
        {
          backgroundColor: 'transparent',
          title: {
            text: '模式关联挖掘',
            subtext: '等待累积异常数据...',
            left: 'center',
            top: 8,
            textStyle: { color: '#e5e7eb', fontSize: 14, fontFamily: 'DM Sans' },
            subtextStyle: { color: '#6b7280', fontSize: 11 },
          },
          tooltip: { show: false },
        },
        true
      )
      return
    }
    const option: EChartsOption = {
      backgroundColor: 'transparent',
      title: {
        text: '模式关联挖掘 · 故障传播链',
        subtext: '皮尔逊相关系数 > 0.8 的传感器关联',
        left: 'center',
        top: 8,
        textStyle: { color: '#e5e7eb', fontSize: 14, fontFamily: 'DM Sans' },
        subtextStyle: { color: '#6b7280', fontSize: 11 },
      },
      tooltip: {
        backgroundColor: 'rgba(17, 24, 39, 0.95)',
        borderColor: '#1e293b',
        borderWidth: 1,
        textStyle: { color: '#e5e7eb', fontSize: 12, fontFamily: 'DM Sans' },
        formatter: (p: any) => {
          if (p.dataType === 'node') {
            const d = p.data
            if (d.id && String(d.id).startsWith('pattern:')) {
              return `<b style="color:#a855f7">${d.name}</b><br/>出现次数: <b style="color:#a855f7">${d.value}</b>`
            }
            return `<b style="color:${d.itemStyle?.color || '#fff'}">${d.name}</b><br/>异常次数: <b style="color:#ff4757">${d.value}</b>`
          }
          if (p.dataType === 'edge') {
            const d = p.data
            const corr = d.correlation ?? '-'
            return `共现次数: <b style="color:#ff4757">${d.value}</b><br/>相关系数: <b style="color:#00e5a0">${corr}</b>`
          }
          return ''
        },
      },
      legend: [
        {
          data: graphData.categories.map((c: any) => c.name),
          textStyle: { color: '#9ca3af', fontSize: 11, fontFamily: 'DM Sans' },
          bottom: 6,
          itemWidth: 10,
          itemHeight: 10,
        },
      ],
      animationDuration: 600,
      animationEasingUpdate: 'quinticInOut',
      series: [
        {
          name: '关联网络',
          type: 'graph',
          layout: 'force',
          data: graphData.nodes,
          links: graphData.links,
          categories: graphData.categories,
          roam: true,
          draggable: true,
          label: {
            show: true,
            position: 'right',
            formatter: '{b}',
            color: '#e5e7eb',
            fontSize: 12,
            fontFamily: 'JetBrains Mono',
          },
          lineStyle: {
            color: '#f59e0b',
            curveness: 0.08,
            width: 3,
          },
          emphasis: {
            focus: 'adjacency',
            lineStyle: { width: 6 },
            label: { fontSize: 14, fontWeight: 'bold' },
          },
          force: {
            repulsion: 260,
            edgeLength: [70, 150],
            gravity: 0.05,
          },
          edgeSymbol: ['none', 'arrow'],
          edgeSymbolSize: [0, 8],
        },
      ],
    }
    chart.setOption(option, true)
  }, [graphData])

  return (
    <div
      ref={ref}
      className="w-full h-full"
    />
  )
}
