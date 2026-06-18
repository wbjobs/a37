import numpy as np
from collections import deque
from scipy.signal import resample
from model import predict


class AnomalyDetector:
    def __init__(self, window_seconds=60, target_fs=1.0, history_minutes=2):
        self.window_seconds = window_seconds
        self.target_fs = target_fs
        self.window_size = int(window_seconds * target_fs)
        self.timestamp_buffer = deque(maxlen=300)
        self.value_buffer = deque(maxlen=300)
        self.error_history = deque(maxlen=history_minutes * 60)
        self.running_mean = np.zeros(3)
        self.running_var = np.ones(3)
        self.running_count = 0
        self.anomaly_history = []
        self.min_samples_for_threshold = 30
        self.base_threshold = 0.5
        self.mad_k = 3.0
        self._last_resampled_values = None
        self._last_resampled_timestamps = None
        self.resample_buffers = []

    def _update_stats(self, values):
        arr = np.array(values)
        self.running_count += 1
        delta = arr - self.running_mean
        self.running_mean += delta / self.running_count
        delta2 = arr - self.running_mean
        self.running_var += delta * delta2
        self.running_var = np.maximum(self.running_var, 1e-8)

    def _normalize(self, data_array):
        if self.running_count < 2:
            return data_array
        std = np.sqrt(self.running_var / (self.running_count - 1))
        std = np.maximum(std, 1e-8)
        return (data_array - self.running_mean) / std

    def _resample_to_uniform(self):
        if len(self.timestamp_buffer) < 10:
            return None
        timestamps = np.array(list(self.timestamp_buffer))
        values = np.array(list(self.value_buffer))
        t_start = timestamps[-1] - self.window_seconds
        t_end = timestamps[-1]
        valid_mask = timestamps >= t_start
        t_valid = timestamps[valid_mask]
        v_valid = values[valid_mask]
        if len(t_valid) < 5:
            return None
        duration = t_end - t_start
        if duration < self.window_seconds * 0.5:
            return None
        target_count = self.window_size
        if len(t_valid) == 0:
            return None
        sort_idx = np.argsort(t_valid)
        t_sorted = t_valid[sort_idx]
        v_sorted = v_valid[sort_idx]
        if t_sorted[0] == t_sorted[-1]:
            return None
        t_norm = (t_sorted - t_sorted[0]) / (t_sorted[-1] - t_sorted[0])
        t_target = np.linspace(0, 1, target_count)
        resampled_values = np.zeros((target_count, v_sorted.shape[1]))
        for feat in range(v_sorted.shape[1]):
            feat_vals = v_sorted[:, feat]
            if len(feat_vals) >= target_count:
                resampled_values[:, feat] = resample(feat_vals, target_count)
            else:
                if len(t_norm) >= 2 and len(feat_vals) >= 2:
                    resampled_values[:, feat] = np.interp(
                        t_target, t_norm, feat_vals
                    )
                else:
                    resampled_values[:, feat] = np.full(
                        target_count, np.mean(feat_vals)
                    )
        target_timestamps = np.linspace(t_start, t_end, target_count)
        self._last_resampled_timestamps = target_timestamps
        self._last_resampled_values = resampled_values
        return resampled_values

    def _compute_mad_threshold(self):
        if len(self.error_history) < self.min_samples_for_threshold:
            return self.base_threshold
        errors = np.array(list(self.error_history))
        median_err = np.median(errors)
        mad = np.median(np.abs(errors - median_err))
        modified_mad = 1.4826 * mad
        if modified_mad < 1e-8:
            sigma_est = max(np.std(errors), 1e-6)
        else:
            sigma_est = modified_mad
        threshold = median_err + self.mad_k * sigma_est
        return max(threshold, self.base_threshold)

    def process_data(self, model, data_point, device):
        values = [
            data_point["vibration"],
            data_point["temperature"],
            data_point["current"],
        ]
        self.timestamp_buffer.append(data_point["timestamp"])
        self.value_buffer.append(values)
        self._update_stats(values)

        result = {
            "timestamp": data_point["wall_time"],
            "virtual_timestamp": data_point["timestamp"],
            "sampling_interval": data_point.get("sampling_interval", 1.0),
            "sensors": {
                "vibration": data_point["vibration"],
                "temperature": data_point["temperature"],
                "current": data_point["current"],
            },
            "reconstruction_errors": None,
            "dynamic_threshold": None,
            "anomalies": [],
        }

        resampled = self._resample_to_uniform()
        if resampled is None:
            return result

        window_array = resampled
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

        dynamic_threshold = self._compute_mad_threshold()
        result["dynamic_threshold"] = round(dynamic_threshold, 6)

        if latest_point_error > dynamic_threshold:
            anomaly_event = self._generate_anomaly_event(
                per_feature_latest,
                latest_point_error,
                dynamic_threshold,
                data_point["wall_time"],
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
