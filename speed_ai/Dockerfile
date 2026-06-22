# syntax=docker/dockerfile:1.6

FROM python:3.11-slim

WORKDIR /app

# System deps: ffmpeg for pydub, portaudio headers for audio libs
RUN apt-get update && apt-get install -y --no-install-recommends \
    ffmpeg \
    libportaudio2 \
    curl \
 && rm -rf /var/lib/apt/lists/*

COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY . .

ENV SPEED_PORT=8000

EXPOSE 8000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
  CMD curl -fs http://localhost:8000/health || exit 1

CMD ["python", "speed_ai_server.py"]
