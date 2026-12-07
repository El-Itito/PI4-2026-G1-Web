FROM node:22.14.0-bookworm-slim AS frontend-build

WORKDIR /frontend
COPY client/package.json client/package-lock.json ./
RUN npm ci
COPY client/ ./
RUN npm run build

FROM python:3.14-slim

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app
COPY requirements.txt ./
RUN pip install --no-cache-dir -r requirements.txt

COPY . ./
COPY --from=frontend-build /frontend/dist ./client/dist

RUN DJANGO_DEBUG=false SECRET_KEY=build-only-placeholder python manage.py collectstatic --no-input

EXPOSE 10000
CMD ["sh", "-c", "python manage.py migrate && exec gunicorn dentalLab.wsgi:application --bind 0.0.0.0:${PORT:-10000}"]
