FROM python:3.14

COPY requirements.txt /tmp/requirements.txt
RUN pip3 install --no-cache-dir -r /tmp/requirements.txt && rm /tmp/requirements.txt

COPY src /app
COPY alembic.ini /app/alembic.ini
COPY migrations /app/migrations
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh
WORKDIR /app
# Lets `alembic` (a console script) import the wallet package.
ENV PYTHONPATH=/app

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["--reload"]
