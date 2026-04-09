from cerebras.cloud.sdk import Cerebras

# Initialize client
client = Cerebras(
    api_key="csk-9e9mj42yttnn6hptj9hd8yec4cn8rnrd3dffkkw8vecxck9p"
)

# Read URL from file
try:
    with open("url.txt", "r") as file:
        url = file.read().strip()
except FileNotFoundError:
    print("❌ url.txt file not found")
    exit()

# Check if URL is empty
if not url:
    print("❌ No URL found in url.txt")
    exit()

# Create request
chat_completion = client.chat.completions.create(
    messages=[
        {
            "role": "user",
            "content": f"""You are a cybersecurity URL analysis system.

Your task is to classify a URL.

IMPORTANT: You MUST follow the exact output format. Do NOT add any extra text.

---

## ANALYSIS RULES

1. Root domain determines trust
2. Ignore URL path unless clearly malicious
3. Known domains → SAFE
4. Unknown domains → SUSPICIOUS
5. Phishing/typo/impersonation → DANGEROUS

---

## OUTPUT FORMAT (STRICT — NO EXTRA TEXT)

Return EXACTLY this format:

Risk Level: <SAFE | SUSPICIOUS | DANGEROUS>
Risk Score: <number between 0 and 100>
Reason: <one short sentence>

---

## VERY IMPORTANT RULES

- DO NOT explain anything
- DO NOT add headings
- DO NOT add analysis
- DO NOT add extra lines
- DO NOT add markdown
- ONLY return the 3 lines above
- If you violate this, the system will fail

---

URL: {url}
"""
        }
    ],
    model="llama3.1-8b",
    max_tokens=120
)

# Print result
print(chat_completion.choices[0].message.content)