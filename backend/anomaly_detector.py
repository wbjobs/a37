import numpy as np
from collections import deque
from model import predict


class AnomalyDetector:
    def __init__(self, window_size=60, history_minutes=2):
        self.window_size = window_size
        self.window = deque(maxlen=window_size)
        self.error_history = deque(maxlen=history_minutes * 60)
        self.running_mean = np.zeros(3)
        self.running_var = np.ones(3)
        self.running_count = 0
        self.anomaly_history = []
        self.min_samples_for_threshold = 30
        self.base_threshold = 0.5

    def _update_stats(self, data_point):
        values = np.array(
            [data_point["vibration"], data_point["temperature"], data_point["current"]]
        )
        self.running_count += 1
        delta = values - self.running_mean
        self.running_mean += delta / self.running_count
        delta2 = values - self.running_mean
        self.running_var += delta * delta2
        self.running_var = np.maximum(self.running_var, 1e-8)

    def _normalize(self, data_array):
        if self.running_count < 2:
            return data_array
        std = np.sqrt(self.running_var / (self.running_count - 1))
        std = np.maximum(std, 1e-8)
        return (data_array - self.running_mean) / std

    def process_data(self, model, data_point, device):
        self._update_stats(data_point)
        values = [data_point["vibration"], data_point["temperature"], data_point["current"]]
        self.window.append(values)

        result = {
            "timestamp": data_point["timestamp"],
            "sensors": {
                "vibration": data_point["vibration"],
                "temperature": data_point["temperature"],
                "current": data_point["current"],
            },
            "reconstruction_errors": None,
            "dynamic_threshold": None,
            "anomalies": [],
        }

        if len(self.window) == self.window_size:
            window_array = np.array(self.window)
            normalized = self._normalize(window_array)
            reconstructed = predict(model, normalized, device)
            if reconstructed.ndim == 3:
                reconstructed = reconstructed[0]

            per_point_mse = np.mean((normalized - reconstructed) ** 2, axis=1)
            latest_point_error = float(per_point_mse[-1])

            per_feature_latest = (normalized[-1] - reconstructed[-1]) ** 2
            mse_list = [round(float(e), 6) for e in per_feature_latest]

            result["reconstruction_errors"] = {
                "vibration": mse_list[0],
                "temperature": mse_list[1],
                "current": mse_list[2],
            }

            self.error_history.append(latest_point_error)

            if len(self.error_history) >= self.min_samples_for_threshold:
                mean_err = float(np.mean(list(self.error_history)))
                dynamic_threshold = max(2.0 * mean_err, self.base_threshold)
            else:
                dynamic_threshold = self.base_threshold
            result["dynamic_threshold"] = round(dynamic_threshold, 6)

            if latest_point_error > dynamic_threshold:
                anomaly_event = self._generate_anomaly_event(
                    per_feature_latest, latest_point_error, dynamic_threshold, data_point["timestamp"]
                )
                result["anomalies"].append(anomaly_event)
                self.anomaly_history.append(anomaly_event)
                if len(self.anomaly_history) > 1000:
                    self.anomaly_history = self.anomaly_history[-500:]

        return result

    def _generate_anomaly_event(self, mse_per_feature, error, threshold, timestamp):
        sensor_errors = {
            "vibration": mse_per_feature[0],
            "temperature": mse_per_feature[1],
            "current": mse_per_feature[2],
        }
        max_sensor = max(sensor_errors, key=sensor_errors.get)
        affected_sensors = [
            s for s, e in sensor_errors.items() if e > threshold / 2.0
        ]
        if len(affected_sensors) >= 2:
            description = "疑似异常模式：复合异常"
        else:
            description = self._generate_anomaly_description(max_sensor)
        return {
            "timestamp": timestamp,
            "sensor": max_sensor,
            "error": round(float(error), 6),
            "threshold": round(float(threshold), 6),
            "description": description,
            "affected_sensors": affected_sensors,
        }

    def _generate_anomaly_description(self, sensor):
        descriptions = {
            "vibration": "疑似异常模式：高频震荡",
            "temperature": "疑似异常模式：温度漂移",
            "current": "疑似异常模式：电流尖峰",
        }
        return descriptions.get(sensor, "疑似异常模式：未知异常")
