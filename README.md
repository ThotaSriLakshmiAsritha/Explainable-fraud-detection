# Fraud email and link detector

Quick starter for training a simple TF-IDF + LogisticRegression model to detect fraudulent emails/links.

Usage:

1. Create sample data (optional):

```bash
python create_sample_data.py
```

2. Train model:

```bash
python model_train.py --data sample_data.csv --out model.joblib
```

3. Detect on a single message:

```bash
python detect.py --model model.joblib --text "Please verify your account" --links "http://malicious.example.com"
```

Notes:
- This is a starter/poC. For production use, collect a labeled dataset, add robust URL reputation checks, and consider more advanced models.
