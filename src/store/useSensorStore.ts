import { create } from 'zustand'

interface SensorReading {
  timestamp: number;
  vibration: number;
  temperature: number;
  current: number;
}

interface SiblingSensor {
  sensor: 'vibration' | 'temperature' | 'current';
  correlation: number;
  direction: string;
  cooccurrence_count: number;
}

interface PatternContext {
  target_sensor: string;
  anomaly_description: string;
  sibling_sensors: SiblingSensor[];
  propagation_chain: string[];
}

interface AnomalyEvent {
  timestamp: number;
  sensor: 'vibration' | 'temperature' | 'current';
  error: number;
  threshold: number;
  description: string;
  pattern_context?: PatternContext;
}

interface GraphNode {
  id: string;
  name: string;
  symbolSize: number;
  value: number;
  category: number;
  itemStyle: { color: string };
}

interface GraphLink {
  source: string;
  target: string;
  value: number;
  correlation?: number;
  lineStyle: any;
}

interface GraphData {
  nodes: GraphNode[];
  links: GraphLink[];
  categories: { name: string }[];
}

interface SensorState {
  readings: SensorReading[];
  errors: { vibration: number; temperature: number; current: number }[];
  dynamicThreshold: number;
  anomalies: AnomalyEvent[];
  anomalyTimestamps: Set<number>;
  connected: boolean;
  modelStatus: string;
  graphData: GraphData | null;
  latestPatternContext: PatternContext | null;
  addReading: (
    reading: SensorReading,
    errors: any,
    threshold: number,
    anomalies: AnomalyEvent[],
    graph: GraphData | null,
    patternCtx: PatternContext | null
  ) => void;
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
  graphData: null,
  latestPatternContext: null,

  addReading: (reading, errors, threshold, newAnomalies, graph, patternCtx) =>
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
        graphData: graph ?? state.graphData,
        latestPatternContext: patternCtx ?? state.latestPatternContext,
      };
    }),

  setConnected: (val) => set({ connected: val }),
  setModelStatus: (status) => set({ modelStatus: status }),
}))

