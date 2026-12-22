FROM python:3.11-slim
WORKDIR /app
ENV PYTHONDONTWRITEBYTECODE=1 PYTHONUNBUFFERED=1 INFERENCE_ENGINE=onnx ML_HOSTED=true DEVICE=cpu BATCH_SIZE=4 MAX_BATCH_INPUT=8
COPY requirements-onnx.txt ./
RUN pip install --no-cache-dir -r requirements-onnx.txt
COPY app ./app
COPY models/sentiment_model/config.json models/sentiment_model/tokenizer.json ./models/sentiment_model/
EXPOSE 8000
CMD ["sh", "-c", "uvicorn app.main:app --host 0.0.0.0 --port ${PORT:-8000} --workers 1"]
