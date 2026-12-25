FROM php:8.3-apache
RUN apt-get update && apt-get install -y --no-install-recommends libpq-dev \
    && docker-php-ext-install pdo_pgsql && rm -rf /var/lib/apt/lists/* \
    && a2enmod rewrite \
    && sed -ri 's!/var/www/html!/var/www/app/public!g' /etc/apache2/sites-available/000-default.conf \
    && printf '<Directory /var/www/app/public>\n  AllowOverride All\n  Require all granted\n</Directory>\nServerTokens Prod\n' > /etc/apache2/conf-enabled/app.conf \
    && cp "$PHP_INI_DIR/php.ini-production" "$PHP_INI_DIR/php.ini"
WORKDIR /var/www/app
COPY . .
# Bring the database up to date before serving. Does nothing when it already is.
CMD ["sh", "-c", "php bin/migrate.php && exec apache2-foreground"]
