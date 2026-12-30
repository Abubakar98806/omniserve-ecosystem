# syntax=docker/dockerfile:1.7
#
# OmniServe SaaS API: PHP 8.3-FPM + Nginx + Supervisor (queue worker + scheduler)
# in one container, sized for Render.com's free web service (512 MB RAM).
#
#   docker build -t omniserve-api .
#   docker run -p 10000:10000 --env-file .env.production omniserve-api

############################
# Base: PHP + system packages
############################
FROM php:8.3-fpm-bookworm AS base

COPY --from=mlocati/php-extension-installer:2 /usr/bin/install-php-extensions /usr/local/bin/

RUN set -eux; \
    apt-get update; \
    apt-get install -y --no-install-recommends nginx supervisor gettext-base ca-certificates curl unzip; \
    install-php-extensions pdo_mysql bcmath intl zip opcache pcntl; \
    rm -rf /var/lib/apt/lists/* /etc/nginx/sites-enabled/default; \
    ln -sf /dev/stdout /var/log/nginx/access.log; \
    ln -sf /dev/stderr /var/log/nginx/error.log; \
    cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"

COPY docker/php.ini "$PHP_INI_DIR/conf.d/zz-omniserve.ini"
COPY docker/php-fpm.conf /usr/local/etc/php-fpm.d/zz-omniserve.conf

WORKDIR /var/www/html

############################
# Build: production Composer dependencies
############################
FROM base AS vendor

COPY --from=composer:2 /usr/bin/composer /usr/bin/composer

COPY composer.json composer.lock ./
RUN composer install --no-dev --prefer-dist --no-interaction --no-progress --no-scripts --no-autoloader

COPY . .
RUN set -eux; \
    rm -f bootstrap/cache/*.php; \
    composer dump-autoload --no-dev --optimize --classmap-authoritative --no-interaction; \
    rm -rf tests

############################
# Runtime image
############################
FROM base AS runtime

ENV APP_ENV=production \
    APP_DEBUG=false \
    LOG_CHANNEL=stderr \
    LOG_LEVEL=info \
    PORT=10000 \
    RUN_MIGRATIONS=true \
    SEED_WORKSPACES=true \
    RUN_QUEUE_WORKER=true \
    RUN_SCHEDULER=true

COPY --from=vendor --chown=www-data:www-data /var/www/html /var/www/html
COPY docker/nginx.conf.template /etc/nginx/omniserve.conf.template
COPY docker/supervisord.conf /etc/supervisor/omniserve.conf
COPY --chmod=0755 docker-entrypoint.sh /usr/local/bin/docker-entrypoint.sh

EXPOSE 10000

HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    CMD curl -fsS "http://127.0.0.1:${PORT}/api/ping" || exit 1

ENTRYPOINT ["docker-entrypoint.sh"]
CMD ["/usr/bin/supervisord", "-c", "/etc/supervisor/omniserve.conf"]
