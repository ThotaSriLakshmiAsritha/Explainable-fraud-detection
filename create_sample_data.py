import csv

SAMPLE = [
    ("Dear user, your account needs verification. Click http://192.168.0.1/verify to confirm.", 1),
    ("Your bank account was accessed. Verify your password at http://secure-bank.example.com/login", 1),
    ("Hi team, the meeting is at 3pm. See agenda here: https://example.com/agenda", 0),
    ("Please review the attached invoice.", 0),
    ("URGENT: Your payment failed. Update payment at http://pay-example.com/secure", 1),
    ("Monthly newsletter: tips and updates", 0),
    ("Confirm your subscription by clicking http://example.com/confirm", 0),
    ("Reset your password immediately: http://10.0.0.2/reset@malicious.com", 1)
]


def generate(path='sample_data.csv'):
    with open(path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['text','label'])
        for t,l in SAMPLE:
            writer.writerow([t,l])
    print(f'Wrote {len(SAMPLE)} examples to {path}')


if __name__ == '__main__':
    generate()
