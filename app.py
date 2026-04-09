import subprocess
import sys
from pathlib import Path

from flask import Flask, jsonify, request
from flask_cors import CORS


app = Flask(__name__)
CORS(app)

BASE_DIR = Path(__file__).resolve().parent
URL_FILE = BASE_DIR / "url.txt"
CERE_SCRIPT = BASE_DIR / "cere.py"


def parse_cere_output(output_text):
    risk_level = None
    risk_score = None
    reason = None

    for raw_line in output_text.splitlines():
        line = raw_line.strip()
        if not line or ":" not in line:
            continue

        key, value = line.split(":", 1)
        key = key.strip().lower()
        value = value.strip()

        if key == "risk level":
            risk_level = value
        elif key == "risk score":
            risk_score = value
        elif key == "reason":
            reason = value

    if not risk_level or not risk_score or not reason:
        raise ValueError("Could not parse cere.py output.")

    return {
        "risk_level": risk_level,
        "risk_score": risk_score,
        "reason": reason,
    }


@app.post("/analyze-url")
def analyze_url_route():
    data = request.get_json(silent=True) or {}
    url = data.get("url", "")

    if not url:
        return jsonify({"error": "Missing url in request body."}), 400

    try:
        URL_FILE.write_text(url, encoding="utf-8")
    except OSError as exc:
        return jsonify({"error": f"Failed to write url.txt: {exc}"}), 500

    try:
        completed = subprocess.run(
            [sys.executable, str(CERE_SCRIPT)],
            cwd=str(BASE_DIR),
            capture_output=True,
            text=True,
            check=False,
        )
    except OSError as exc:
        return jsonify({"error": f"Failed to start cere.py: {exc}"}), 500

    if completed.returncode != 0:
        error_output = (completed.stderr or completed.stdout or "").strip()
        return jsonify({"error": error_output or "cere.py failed to run."}), 500

    output_text = (completed.stdout or "").strip()
    if not output_text:
        return jsonify({"error": "cere.py produced no output."}), 500

    try:
        result = parse_cere_output(output_text)
        return jsonify(result)
    except ValueError as exc:
        return jsonify({"error": str(exc), "raw_output": output_text}), 500


if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)