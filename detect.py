import argparse
import joblib
import re
import numpy as np
from urllib.parse import urlparse



# ==============================
# REQUIRED FOR PICKLE LOADING
# ==============================

def structural_features(text_series):
    features = []

    for text in text_series:
        text = str(text).lower()

        has_link = int(bool(re.search(r'http[s]?://', text)))
        has_google_form = int("forms.gle" in text)
        urgency_words = len(re.findall(r'urgent|immediate|final|act now|limited', text))
        money_words = len(re.findall(r'cash|profit|earn|loan|refund|prize', text))
        authority_words = len(re.findall(r'government|bank|rbi|aicte|court|income tax', text))
        exclamation_count = text.count("!")

        features.append([
            has_link,
            has_google_form,
            urgency_words,
            money_words,
            authority_words,
            exclamation_count
        ])

    return np.array(features)


# ==============================
# CONFIGURATION
# ==============================

THRESHOLD = 0.50

SUSPICIOUS_DOMAINS = [
    "forms.gle",
    "bit.ly",
    "tinyurl",
    "t.me",
    "wa.me",
]

FREE_EMAIL_PROVIDERS = [
    "gmail.com",
    "yahoo.com",
    "outlook.com",
    "hotmail.com",
    "protonmail.com"
]

SUSPICIOUS_TLDS = [
    ".xyz",
    ".top",
    ".online",
    ".info",
    ".site"
]


# ==============================
# LINK RISK SCORE
# ==============================

def link_risk_score(text):
    urls = re.findall(r'http[s]?://\S+', text.lower())
    if not urls:
        return 0.0

    suspicious = 0

    for url in urls:
        parsed = urlparse(url)
        host = parsed.netloc

        if any(domain in host for domain in SUSPICIOUS_DOMAINS):
            suspicious += 1

        if re.search(r'\d+\.\d+\.\d+\.\d+', host):
            suspicious += 1

    return suspicious / len(urls)


# ==============================
# MANIPULATION SCORE
# ==============================

def manipulation_score(text):
    text = text.lower()

    urgency = len(re.findall(r'urgent|immediate|final|limited|act now', text))
    reward = len(re.findall(r'prize|cash|reward|profit|earn|bonus', text))
    authority = len(re.findall(r'government|bank|rbi|court|income tax|aicte', text))

    return min((urgency + reward + authority) / 10, 1.0)


# ==============================
# SENDER RISK SCORE
# ==============================

def sender_risk_score(sender, text):
    if not sender:
        return 0.0

    sender = sender.lower()

    # Extract domain
    if "@" not in sender:
        return 0.3

    domain = sender.split("@")[-1]

    risk = 0.0

    # 1️⃣ Free email provider pretending to be company
    if domain in FREE_EMAIL_PROVIDERS:
        if re.search(r'accenture|ibm|microsoft|bank|government|aicte|internship', text.lower()):
            risk += 0.6
        else:
            risk += 0.3

    # 2️⃣ Suspicious TLD
    if any(domain.endswith(tld) for tld in SUSPICIOUS_TLDS):
        risk += 0.4

    # 3️⃣ Too many numbers in domain
    if len(re.findall(r'\d', domain)) >= 4:
        risk += 0.3

    return min(risk, 1.0)


# ==============================
# MAIN PREDICTION FUNCTION
# ==============================

def predict(model_path, text, sender=None):
    model = joblib.load(model_path)

    # ML probability
    ml_prob = model.predict_proba([text])[0][1]

    # Extra signals
    link_score = link_risk_score(text)
    manip_score = manipulation_score(text)
    sender_score = sender_risk_score(sender, text)

    # Final blended score
    final_score = (
        0.65 * ml_prob
        + 0.15 * link_score
        + 0.10 * manip_score
        + 0.10 * sender_score
    )

    final_score = min(final_score, 1.0)
    final_prediction = 1 if final_score >= THRESHOLD else 0

    return {
        "ml_probability": ml_prob,
        "link_score": link_score,
        "manipulation_score": manip_score,
        "sender_score": sender_score,
        "final_score": final_score,
        "threshold": THRESHOLD,
        "prediction": final_prediction
    }


# ==============================
# CLI ENTRY
# ==============================

if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--model", default="model.joblib")
    parser.add_argument("--text", default="")
    parser.add_argument("--sender", default=None)
    args = parser.parse_args()

    result = predict(args.model, args.text, args.sender)
    print(result)
