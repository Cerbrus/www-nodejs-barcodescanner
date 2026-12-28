FROM debian:trixie-slim@sha256:faa19aad47c2bab02ff384beff2e98af8a452d6a089015a639b502e123d48979

RUN apt-get update \
    && apt-get install -y --no-install-recommends python3 python3-evdev \
    && rm -rf /var/lib/apt/lists/*

WORKDIR /app
COPY agent.py .

ENV PYTHONUNBUFFERED=1
CMD ["python3", "agent.py"]
