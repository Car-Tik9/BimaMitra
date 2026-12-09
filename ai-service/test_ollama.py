
import requests

url = "http://localhost:11434/api/generate"

payload = {
    "model": "qwen2.5:1.5b",
    "prompt": "Explain what a health insurance waiting period means in two sentences.",
    "stream": False
}

response = requests.post(url, json=payload, timeout=120)

response.raise_for_status()

result = response.json()

print(result["response"])
