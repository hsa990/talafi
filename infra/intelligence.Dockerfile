# UNTESTED. Private FastAPI service; non-root; model artifacts baked in read-only.
FROM python:3.11-slim
WORKDIR /svc
COPY services/intelligence/requirements.lock.txt ./
RUN pip install --no-cache-dir -r requirements.lock.txt
COPY services/intelligence/app ./app
COPY services/intelligence/models ./models
RUN useradd --uid 10002 talafi
USER talafi
EXPOSE 8008
CMD ["python", "-m", "uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8008", "--log-level", "warning"]
