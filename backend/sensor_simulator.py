import numpy as np
import time


class SensorSimulator:
    def __init__(self, seed=None):
        self.rng = np.random.default_rng(seed)
        self.step = 0
        self.virtual_time = 0.0
        self.vibration_baseline = 2.5
        self.temperature_baseline = 60.0
        self.current_baseline = 15.0
        self.anomaly_active = False
        self.anomaly_type = None
        self.anomaly_counter = 0
        self.anomaly_duration = 0
        self.anomaly_end_vtime = 0.0

    def _should_inject_anomaly(self):
        if self.anomaly_active:
            if self.virtual_time >= self.anomaly_end_vtime:
                self.anomaly_active = False
                self.anomaly_type = None
                self.anomaly_counter = 0
            else:
                self.anomaly_counter += 1
                return True
        if self.rng.random() < 0.04:
            self.anomaly_active = True
            self.anomaly_type = self.rng.choice(
                ["high_freq", "temp_drift", "current_spike"]
            )
            duration_virtual = self.rng.uniform(15.0, 45.0)
            self.anomaly_end_vtime = self.virtual_time + duration_virtual
            self.anomaly_counter = 0
            return True
        return False

    def generate(self):
        sampling_interval = self.rng.uniform(0.1, 2.0)
        self.virtual_time += sampling_interval
        self.step = int(self.virtual_time * 10)
        t = self.virtual_time
        vibration = (
            self.vibration_baseline
            + 0.5 * np.sin(t * 0.1)
            + self.rng.normal(0, 0.2)
        )
        temperature = (
            self.temperature_baseline
            + 3.0 * np.sin(t * 0.05)
            + self.rng.normal(0, 0.5)
        )
        current = (
            self.current_baseline
            + 2.0 * np.sin(t * 0.08)
            + self.rng.normal(0, 0.3)
        )
        is_anomaly = self._should_inject_anomaly()
        if is_anomaly:
            if self.anomaly_type == "high_freq":
                vibration += 5.0 * np.sin(t * 2.5) + self.rng.normal(0, 1.0)
            elif self.anomaly_type == "temp_drift":
                drift = self.anomaly_counter * 0.5
                temperature += drift + self.rng.normal(0, 0.5)
            elif self.anomaly_type == "current_spike":
                current += self.rng.normal(12.0, 3.0)
        vibration = max(0.1, vibration)
        temperature = max(20.0, temperature)
        current = max(0.5, current)
        return {
            "timestamp": self.virtual_time,
            "wall_time": time.time(),
            "sampling_interval": round(sampling_interval, 3),
            "vibration": round(float(vibration), 4),
            "temperature": round(float(temperature), 4),
            "current": round(float(current), 4),
        }
