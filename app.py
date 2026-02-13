from flask import Flask, request, jsonify
from flask_cors import CORS
from detect import predict

app = Flask(__name__)
CORS(app)

@app.route("/predict", methods=["POST"])
def predict_email():
    data = request.json

    text = data.get("text", "")
    sender = data.get("sender", None)

    result = predict(text, sender)

    return jsonify(result)

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8000, debug=True)
