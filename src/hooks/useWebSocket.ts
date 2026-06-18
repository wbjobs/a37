import { useEffect } from 'react'
import { io } from 'socket.io-client'
import { useSensorStore } from '@/store/useSensorStore'

export function useWebSocket() {
  const { addReading, setConnected, setModelStatus, connected } = useSensorStore()

  useEffect(() => {
    const socket = io('http://localhost:5001', {
      transports: ['websocket', 'polling'],
    })

    socket.on('connect', () => {
      setConnected(true)
    })

    socket.on('disconnect', () => {
      setConnected(false)
    })

    socket.on('sensor_data', (data: any) => {
      const reading = {
        timestamp: data.timestamp,
        vibration: data.sensors?.vibration ?? 0,
        temperature: data.sensors?.temperature ?? 0,
        current: data.sensors?.current ?? 0,
      }
      const errors = {
        vibration: data.reconstruction_errors?.vibration ?? 0,
        temperature: data.reconstruction_errors?.temperature ?? 0,
        current: data.reconstruction_errors?.current ?? 0,
      }
      const threshold = data.dynamic_threshold ?? 0
      const anomalies = data.anomalies ?? []
      addReading(reading, errors, threshold, anomalies)
    })

    fetch('http://localhost:5001/api/status')
      .then((res) => res.json())
      .then((data) => {
        if (data.model_loaded) {
          setModelStatus('已加载')
        }
      })
      .catch(() => setModelStatus('未连接'))

    return () => {
      socket.disconnect()
    }
  }, [])

  return { connected }
}
