FROM python:3.14

COPY requirements.txt /tmp/requirements.txt
RUN pip3 install --no-cache-dir -r /tmp/requirements.txt && rm /tmp/requirements.txt

# Kept outside /app so the ./lotto/src:/app dev volume doesn't hide them.
COPY alembic.ini /opt/alembic/alembic.ini
COPY migrations /opt/alembic/migrations
COPY --chmod=755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

COPY src /app
WORKDIR /app
# Lets `alembic` (a console script) import the lotto package.
ENV PYTHONPATH=/app

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["--reload"]
