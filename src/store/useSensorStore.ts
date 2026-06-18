import { create } from 'zustand'

interface SensorReading {
  timestamp: number;
  vibration: number;
  temperature: number;
  current: number;
}

interface AnomalyEvent {
  timestamp: number;
  sensor: 'vibration' | 'temperature' | 'current';
  error: number;
  threshold: number;
  description: string;
}

interface SensorState {
  readings: SensorReading[];
  errors: { vibration: number; temperature: number; current: number }[];
  dynamicThreshold: number;
  anomalies: AnomalyEvent[];
  anomalyTimestamps: Set<number>;
  connected: boolean;
  modelStatus: string;
  addReading: (reading: SensorReading, errors: any, threshold: number, anomalies: AnomalyEvent[]) => void;
  setConnected: (val: boolean) => void;
  setModelStatus: (status: string) => void;
}

const MAX_READINGS = 120;
const MAX_ANOMALIES = 50;

export const useSensorStore = create<SensorState>((set) => ({
  readings: [],
  errors: [],
  dynamicThreshold: 0,
  anomalies: [],
  anomalyTimestamps: new Set<number>(),
  connected: false,
  modelStatus: '未加载',

  addReading: (reading, errors, threshold, newAnomalies) =>
    set((state) => {
      const nextReadings = [...state.readings, reading].slice(-MAX_READINGS);
      const nextErrors = [...state.errors, errors].slice(-MAX_READINGS);
      const nextAnomalies = [...state.anomalies, ...newAnomalies].slice(-MAX_ANOMALIES);
      const nextTimestamps = new Set(state.anomalyTimestamps);
      for (const a of newAnomalies) {
        nextTimestamps.add(a.timestamp);
      }
      return {
        readings: nextReadings,
        errors: nextErrors,
        dynamicThreshold: threshold,
        anomalies: nextAnomalies,
        anomalyTimestamps: nextTimestamps,
      };
    }),

  setConnected: (val) => set({ connected: val }),
  setModelStatus: (status) => set({ modelStatus: status }),
}))
