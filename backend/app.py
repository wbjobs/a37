import time
import threading
from flask import Flask, jsonify
from flask_socketio import SocketIO
from flask_cors import CORS
from model import load_or_create_model
from sensor_simulator import SensorSimulator
from anomaly_detector import AnomalyDetector

app = Flask(__name__)
app.config["SECRET_KEY"] = "industrial-sensor-dashboard"
CORS(app)
socketio = SocketIO(app, cors_allowed_origins="*", async_mode="threading")

model, device = load_or_create_model()
simulator = SensorSimulator(seed=42)
detector = AnomalyDetector()
start_time = time.time()
running = True


def background_thread():
    while running:
        data_point = simulator.generate()
        result = detector.process_data(model, data_point, device)
        socketio.emit("sensor_data", result)
        interval = data_point.get("sampling_interval", 1.0)
        time.sleep(max(interval * 0.2, 0.05))


@app.route("/api/status")
def get_status():
    uptime = time.time() - start_time
    hours = int(uptime // 3600)
    minutes = int((uptime % 3600) // 60)
    seconds = int(uptime % 60)
    buf_size = len(detector.timestamp_buffer)
    resampled_ready = detector._last_resampled_values is not None
    return jsonify(
        {
            "status": "running",
            "model_loaded": True,
            "device": str(device),
            "uptime_seconds": round(uptime, 2),
            "uptime_formatted": f"{hours:02d}:{minutes:02d}:{seconds:02d}",
            "window_size": detector.window_size,
            "buffer_size": buf_size,
            "resample_ready": resampled_ready,
            "error_history_size": len(detector.error_history),
        }
    )


@app.route("/api/history")
def get_history():
    return jsonify(
        {
            "total_anomalies": len(detector.anomaly_history),
            "anomalies": detector.anomaly_history[-50:],
        }
    )


@socketio.on("connect")
def handle_connect():
    socketio.emit("sensor_data", {"type": "connected", "message": "Sensor stream active"})


@socketio.on("disconnect")
def handle_disconnect():
    pass


if __name__ == "__main__":
    thread = threading.Thread(target=background_thread, daemon=True)
    thread.start()
    socketio.run(app, host="0.0.0.0", port=5001, debug=False)
