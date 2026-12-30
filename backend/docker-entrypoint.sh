#!/bin/sh
# Container entrypoint for Render.com (or any Docker host).
#
# 1. Renders the Nginx config for the port Render assigns ($PORT).
# 2. Prepares writable storage and caches config/routes/events.
# 3. Waits for the database, runs migrations and seeds the initial workspaces when empty.
# 4. Hands over to Supervisor (php-fpm, nginx, queue worker, scheduler).
set -eu

cd /var/www/html

log() { echo "[entrypoint] $*"; }

PORT="${PORT:-10000}"
export PORT
envsubst '${PORT}' < /etc/nginx/omniserve.conf.template > /etc/nginx/conf.d/default.conf
log "nginx will listen on port ${PORT}"

if [ -z "${APP_KEY:-}" ]; then
    APP_KEY="base64:$(head -c 32 /dev/urandom | base64)"
    export APP_KEY
    log "WARNING: APP_KEY is not set. Generated a temporary key; set APP_KEY in your environment."
fi

mkdir -p storage/app/public storage/framework/cache/data storage/framework/sessions \
    storage/framework/views storage/framework/testing storage/logs bootstrap/cache

php artisan config:cache
php artisan route:cache
php artisan event:cache

if [ "${RUN_MIGRATIONS}" = "true" ]; then
    attempt=1
    max_attempts="${DB_WAIT_ATTEMPTS:-10}"
    until php artisan migrate --force --no-interaction; do
        if [ "$attempt" -ge "$max_attempts" ]; then
            log "ERROR: migrations failed after ${attempt} attempts."
            exit 1
        fi
        log "database not ready (attempt ${attempt}/${max_attempts}); retrying in 5s..."
        attempt=$((attempt + 1))
        sleep 5
    done

    if [ "${SEED_WORKSPACES}" = "true" ]; then
        php artisan omniserve:seed-if-empty
    fi
fi

chown -R www-data:www-data storage bootstrap/cache

log "starting supervisor"
exec "$@"
