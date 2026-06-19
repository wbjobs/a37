import numpy as np
from collections import deque, defaultdict


class PatternAnalyzer:
    def __init__(self, correlation_window_seconds=300, pearson_threshold=0.8, max_events=500):
        self.correlation_window = correlation_window_seconds
        self.pearson_threshold = pearson_threshold
        self.sensor_names = ["vibration", "temperature", "current"]
        self.sensor_index = {s: i for i, s in enumerate(self.sensor_names)}
        self.n = len(self.sensor_names)
        self.cooccurrence_matrix = defaultdict(lambda: defaultdict(int))
        self.anomaly_events_log = deque(maxlen=max_events)
        self.sensor_timeseries = {s: deque(maxlen=1500) for s in self.sensor_names}
        self.timestamps_queue = deque(maxlen=1500)
        self.correlation_cache = {}
        self._cache_ttl = 0

    def record_sensor_reading(self, timestamp, values):
        self.timestamps_queue.append(timestamp)
        for s in self.sensor_names:
            self.sensor_timeseries[s].append(values[s])

    def record_anomaly(self, anomaly_event):
        event = {
            "timestamp": anomaly_event["timestamp"],
            "virtual_timestamp": anomaly_event.get("virtual_timestamp", anomaly_event["timestamp"]),
            "sensor": anomaly_event["sensor"],
            "description": anomaly_event.get("description", "未知异常"),
            "error": anomaly_event.get("error", 0),
            "affected_sensors": anomaly_event.get("affected_sensors", [anomaly_event["sensor"]]),
        }
        self.anomaly_events_log.append(event)
        pattern_key = event["description"]
        for s in event["affected_sensors"]:
            self.cooccurrence_matrix[pattern_key][s] += 1
        for i in range(len(event["affected_sensors"])):
            for j in range(i + 1, len(event["affected_sensors"])):
                s1, s2 = sorted([event["affected_sensors"][i], event["affected_sensors"][j]])
                self.cooccurrence_matrix[f"pair:{s1}-{s2}"][pattern_key] += 1

    def _pearson_correlation(self, x, y):
        if len(x) < 5 or len(y) < 5:
            return 0.0
        n = min(len(x), len(y))
        x_arr = np.array(x[-n:], dtype=np.float64)
        y_arr = np.array(y[-n:], dtype=np.float64)
        mx = x_arr.mean()
        my = y_arr.mean()
        x_centered = x_arr - mx
        y_centered = y_arr - my
        denom = np.sqrt((x_centered ** 2).sum() * (y_centered ** 2).sum())
        if denom < 1e-12:
            return 0.0
        return float((x_centered * y_centered).sum() / denom)

    def find_sibling_sensors(self, target_sensor, current_virtual_time):
        siblings = []
        t_start = current_virtual_time - self.correlation_window
        timestamps = np.array(list(self.timestamps_queue))
        if len(timestamps) < 10:
            return siblings
        valid_mask = timestamps >= t_start
        if valid_mask.sum() < 10:
            return siblings
        target_idx = self.sensor_index.get(target_sensor)
        if target_idx is None:
            return siblings
        target_series = []
        for i, ok in enumerate(valid_mask):
            if ok:
                target_series.append(self.sensor_timeseries[target_sensor][i])
        target_arr = np.array(target_series)
        if len(target_arr) < 10:
            return siblings
        target_std = target_arr.std()
        if target_std < 1e-8:
            return siblings
        target_z = (target_arr - target_arr.mean()) / target_std
        for other in self.sensor_names:
            if other == target_sensor:
                continue
            other_series = []
            for i, ok in enumerate(valid_mask):
                if ok:
                    other_series.append(self.sensor_timeseries[other][i])
            other_arr = np.array(other_series)
            if len(other_arr) < 10:
                continue
            other_std = other_arr.std()
            if other_std < 1e-8:
                continue
            other_z = (other_arr - other_arr.mean()) / other_std
            corr = self._pearson_correlation(list(target_z), list(other_z))
            if abs(corr) >= self.pearson_threshold:
                siblings.append({
                    "sensor": other,
                    "correlation": round(corr, 4),
                    "direction": "正相关" if corr > 0 else "负相关",
                })
        siblings.sort(key=lambda x: -abs(x["correlation"]))
        return siblings

    def analyze_anomaly_context(self, anomaly_event, current_virtual_time):
        target = anomaly_event["sensor"]
        siblings = self.find_sibling_sensors(target, current_virtual_time)
        pattern_key = anomaly_event.get("description", "未知异常")
        pattern_cooccur = dict(self.cooccurrence_matrix.get(pattern_key, {}))
        siblings_detailed = []
        for sib in siblings:
            sib_name = sib["sensor"]
            sib_idx = self.sensor_index[sib_name]
            co_count = pattern_cooccur.get(sib_name, 0)
            siblings_detailed.append({
                **sib,
                "cooccurrence_count": co_count,
            })
        result = {
            "target_sensor": target,
            "anomaly_description": pattern_key,
            "sibling_sensors": siblings_detailed,
            "propagation_chain": [target] + [s["sensor"] for s in siblings_detailed],
        }
        return result

    def get_graph_data(self):
        nodes = []
        for s in self.sensor_names:
            anomaly_count = sum(
                1 for e in self.anomaly_events_log if e["sensor"] == s
            )
            size = max(40, 30 + anomaly_count * 8)
            color_map = {
                "vibration": "#00e5a0",
                "temperature": "#f59e0b",
                "current": "#3b82f6",
            }
            label_map = {
                "vibration": "振动",
                "temperature": "温度",
                "current": "电流",
            }
            nodes.append({
                "id": s,
                "name": label_map.get(s, s),
                "symbolSize": size,
                "value": anomaly_count,
                "category": 0,
                "itemStyle": {"color": color_map.get(s, "#888")},
                "label": {"show": True, "color": "#fff", "fontSize": 12},
            })
        links = []
        processed = set()
        for event in list(self.anomaly_events_log)[-100:]:
            affected = event.get("affected_sensors", [event["sensor"]])
            for i in range(len(affected)):
                for j in range(i + 1, len(affected)):
                    s1, s2 = sorted([affected[i], affected[j]])
                    key = f"{s1}-{s2}"
                    if key not in processed:
                        processed.add(key)
                        count = 0
                        for ev in self.anomaly_events_log:
                            af = ev.get("affected_sensors", [ev["sensor"]])
                            if s1 in af and s2 in af:
                                count += 1
                        if count > 0:
                            virtual_time = event.get("virtual_timestamp", event["timestamp"])
                            sibs = self.find_sibling_sensors(s1, virtual_time)
                            corr_val = 0.0
                            for sb in sibs:
                                if sb["sensor"] == s2:
                                    corr_val = sb["correlation"]
                                    break
                            links.append({
                                "source": s1,
                                "target": s2,
                                "value": count,
                                "correlation": round(corr_val, 4),
                                "lineStyle": {
                                    "width": min(3 + count * 0.8, 10),
                                    "opacity": min(0.4 + count * 0.1, 0.95),
                                    "color": "#ff4757" if count >= 3 else "#f59e0b",
                                },
                            })
        pattern_nodes = []
        pattern_set = set()
        for event in list(self.anomaly_events_log)[-50:]:
            desc = event.get("description", "未知异常")
            if desc not in pattern_set:
                pattern_set.add(desc)
                short = desc.replace("疑似异常模式：", "")
                pattern_nodes.append({
                    "id": f"pattern:{desc}",
                    "name": short,
                    "symbolSize": 35,
                    "value": sum(1 for e in self.anomaly_events_log if e.get("description") == desc),
                    "category": 1,
                    "itemStyle": {"color": "#a855f7"},
                    "label": {"show": True, "color": "#fff", "fontSize": 11},
                })
                affected = event.get("affected_sensors", [event["sensor"]])
                for s in affected[:1]:
                    pattern_key_desc = desc
                    cnt = dict(self.cooccurrence_matrix.get(pattern_key_desc, {})).get(s, 1)
                    links.append({
                        "source": f"pattern:{desc}",
                        "target": s,
                        "value": cnt,
                        "lineStyle": {
                            "type": "dashed",
                            "width": 2,
                            "color": "#a855f7",
                            "opacity": 0.7,
                        },
                    })
        all_nodes = nodes + pattern_nodes
        categories = [
            {"name": "传感器节点"},
            {"name": "异常模式"},
        ]
        return {
            "nodes": all_nodes,
            "links": links,
            "categories": categories,
        }

    def get_pattern_stats(self):
        pattern_counts = defaultdict(int)
        for e in self.anomaly_events_log:
            pattern_counts[e.get("description", "未知异常")] += 1
        pair_counts = {}
        for key, val in self.cooccurrence_matrix.items():
            if key.startswith("pair:"):
                pair_counts[key] = dict(val)
        return {
            "total_anomaly_events": len(self.anomaly_events_log),
            "pattern_counts": dict(pattern_counts),
            "pair_cooccurrence": pair_counts,
        }
