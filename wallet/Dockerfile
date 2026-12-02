FROM python:3.14

COPY requirements.txt /tmp/requirements.txt
RUN pip3 install --no-cache-dir -r /tmp/requirements.txt && rm /tmp/requirements.txt

COPY src /app
COPY alembic.ini /app/alembic.ini
COPY migrations /app/migrations
WORKDIR /app
# Lets `alembic` (a console script) import the wallet package.
ENV PYTHONPATH=/app

ENTRYPOINT ["python", "-m", "uvicorn", "--host", "0.0.0.0", "--port", "8000", "--forwarded-allow-ips", "*", "wallet.main:app"]
CMD ["--reload"]
