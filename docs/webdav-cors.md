# WebDAV Sync: Server Setup (CORS)

ScoreGrid's optional WebDAV sync runs entirely in the browser. When the app is
served from a different origin than the WebDAV server (the normal case: app on
GitHub Pages, files on your own cloud), the browser's **Same-Origin Policy**
applies: every request is preceded by a CORS *preflight* (`OPTIONS`), and the
server must explicitly allow the app's origin.

Stock Nextcloud does **not** send CORS headers on its WebDAV endpoints, and
there is no admin setting for it in core (as of Nextcloud 35; the corresponding
feature request, [nextcloud/server#40537](https://github.com/nextcloud/server/pull/40537),
has been open since 2023). You must configure this on the server side.
This document shows how.

---

## 1. What ScoreGrid needs from the server

The app sends these requests to the configured WebDAV URL:

| Method | Purpose | Extra headers |
|---|---|---|
| `PROPFIND` | discovery / directory listing | `Authorization`, `Depth`, `Content-Type` |
| `GET` | pull & poll (conditional) | `Authorization`, `If-None-Match` |
| `PUT` | push | `Authorization`, `Content-Type`, `If-Match` / `If-None-Match` |

The server must therefore answer the **preflight** (`OPTIONS`, unauthenticated)
with a 2xx status and, for **all responses**, send CORS headers. Note that the
`ETag` must be *exposed* — it is not a CORS-safelisted response header, and
without `Access-Control-Expose-Headers: ETag` the browser hides it from
JavaScript, breaking the app's optimistic-concurrency (If-Match) flow.

Required headers:

```text
Access-Control-Allow-Origin:      <the app's origin, echoed or whitelisted>
Access-Control-Allow-Methods:     GET, PUT, PROPFIND, OPTIONS, HEAD, DELETE, MKCOL
Access-Control-Allow-Headers:     Authorization, Content-Type, Depth,
                                  If-Match, If-None-Match, X-Requested-With
Access-Control-Expose-Headers:    ETag, OC-ETag, OC-FileId, Content-Length,
                                  Last-Modified
```

> **Security note:** use a whitelist (`SetEnvIf`) or echo the `Origin` header
> rather than `Access-Control-Allow-Origin: *`. This is safe here because the
> app authenticates with an explicit `Authorization` header, not cookies — but
> a whitelist is still the cleaner boundary.

---

## 2. Option A (recommended): the WebAppPassword app

If you can install Nextcloud apps, this is the easiest and most robust route —
it survives Nextcloud updates and needs no webserver config:

1. Install **WebAppPassword** from the Nextcloud App Store.
2. Go to **Settings → Administration → WebAppPassword**.
3. Add your app's origin under *"Allowed origins for WebDAV"*
   (e.g. `https://schmaller.github.io`).

The app then answers CORS preflights and adds the necessary headers for the DAV
routes (and the Share API). Done.

---

## 3. Option B: Apache virtual host configuration

Put the following in your Nextcloud vhost (e.g.
`/etc/apache2/sites-available/nextcloud.conf`). Do **not** edit Nextcloud's own
`.htaccess` — it is regenerated on updates
(`occ maintenance:update:htaccess`).

```apache
<VirtualHost *:443>
    ServerName cloud.example.com
    DocumentRoot /var/www/nextcloud

    <Directory /var/www/nextcloud>
        Options -Indexes +FollowSymLinks
        AllowOverride All
        Require all granted
    </Directory>

    # === CORS for browser-based WebDAV clients (ScoreGrid) ==================
    # Whitelist the app origins. Each matched request gets the headers below.
    SetEnvIf Origin "^https://schmaller\.github\.io$" CORS_ORIGIN=$0
    # Temporary origin for local testing (python3 -m http.server 8080):
    SetEnvIf Origin "^http://localhost:8080$"        CORS_ORIGIN=$0

    <IfModule mod_headers.c>
        # Actual responses: echo the whitelisted origin
        Header always set Access-Control-Allow-Origin   "%{CORS_ORIGIN}e" env=CORS_ORIGIN
        Header always set Access-Control-Expose-Headers "ETag, OC-ETag, OC-FileId, OC-Checksum, Content-Length, Last-Modified" env=CORS_ORIGIN

        # Preflight answers (see rewrite rule below -> 204)
        Header always set Access-Control-Allow-Methods  "GET, PUT, PROPFIND, OPTIONS, HEAD, DELETE, MKCOL, COPY, MOVE" env=CORS_ORIGIN
        Header always set Access-Control-Allow-Headers  "Authorization, Content-Type, Depth, Overwrite, Destination, If-Match, If-None-Match, X-Requested-With, X-NC-WebDAV-Patch" env=CORS_ORIGIN
        Header always set Access-Control-Max-Age        "1728000" env=CORS_ORIGIN
    </IfModule>

    # Answer CORS preflights directly with 204, BEFORE authentication/PHP.
    # Matches on REQUEST_URI so it works for webroot AND subdirectory installs.
    <IfModule mod_rewrite.c>
        RewriteEngine On
        RewriteCond %{REQUEST_METHOD} =OPTIONS [NC]
        RewriteCond %{REQUEST_URI} ^/(.*/)?(remote|public)\.php($|/)
        RewriteRule ^ - [R=204,L]
    </IfModule>
    # =========================================================================

    SSLEngine on
    SSLCertificateFile      /etc/letsencrypt/live/cloud.example.com/fullchain.pem
    SSLCertificateKeyFile   /etc/letsencrypt/live/cloud.example.com/privkey.pem

    <FilesMatch "\.php$">
        SetHandler "proxy:unix:/run/php/php8.2-fpm.sock|fcgi://localhost"
    </FilesMatch>

    ErrorLog ${APACHE_LOG_DIR}/nextcloud-error.log
    CustomLog ${APACHE_LOG_DIR}/nextcloud-access.log combined
</VirtualHost>
```

Required modules:

```bash
sudo a2enmod headers rewrite env
sudo systemctl restart apache2
```

### Pitfalls learned the hard way

- **`RewriteRule` pattern context.** In *virtual host context* the pattern is
  matched against the full URL path **including the leading slash**; in
  *per-directory context* (`.htaccess`, `<Directory>`) the leading slash is
  stripped. A pattern like `^remote\.php/` therefore **never matches** in a
  vhost — the preflight falls through to Nextcloud and comes back `401`.
  The `REQUEST_URI`-based condition above avoids this entirely.
- **`ProxyPassMatch` for PHP-FPM** (common in Docker/Bitnami configs) grabs
  `remote.php` in the URL-translation phase *before* mod_rewrite can answer.
  Replace it with the `SetHandler` inside `<FilesMatch "\.php$">` variant
  shown above. On managed setups (Nextcloud AIO) you cannot fix this at the
  Apache layer; put a small reverse proxy in front instead.
- **Apache-level Basic auth** in front of Nextcloud rejects the unauthenticated
  preflight with `401` regardless of rewrite rules. Exempt preflights:
  ```apache
  <RequireAny>
      Require expr "%{REQUEST_METHOD} == 'OPTIONS' && %{HTTP:Origin} != ''"
      Require valid-user
  </RequireAny>
  ```
- **Reverse proxy in front** (nginx/Traefik/LB doing access control)? Then the
  401 may come from *that* layer and the preflight exemption belongs there.

---

## 4. Option C: nginx (reverse proxy in front of Nextcloud)

```nginx
location ~ ^/(remote|public)\.php {
    if ($request_method = OPTIONS) {
        add_header Access-Control-Allow-Origin  $http_origin always;
        add_header Access-Control-Allow-Methods "GET, PUT, PROPFIND, OPTIONS, HEAD, DELETE, MKCOL" always;
        add_header Access-Control-Allow-Headers "Authorization, Content-Type, Depth, If-Match, If-None-Match, X-Requested-With" always;
        add_header Access-Control-Expose-Headers "ETag, OC-ETag, OC-FileId, Content-Length, Last-Modified" always;
        add_header Access-Control-Max-Age 1728000 always;
        add_header Content-Length 0;
        return 204;
    }
    add_header Access-Control-Allow-Origin  $http_origin always;
    add_header Access-Control-Expose-Headers "ETag, OC-ETag, OC-FileId, Content-Length, Last-Modified" always;
    include fastcgi_params;
    fastcgi_param SCRIPT_FILENAME $document_root$fastcgi_script_name;
    fastcgi_pass unix:/run/php/php8.2-fpm.sock;   # your existing PHP handler
}
```

(For a stricter setup, replace `$http_origin` with a `map`-based whitelist.)

---

## 5. Alternative: serve the app from the same origin

If you control the webserver, the simplest setup of all removes the CORS
situation entirely: serve the ScoreGrid static files from the **same origin**
as the WebDAV endpoint (e.g. a `/scoregrid/` path on the Nextcloud vhost, or a
reverse-proxy path that mounts both under one domain). Same-origin requests
need no preflight and no CORS headers, and work with any Nextcloud config.

---

## 6. Public share access (`public.php/webdav`)

To sync into a **public share link** instead of a user account:

- **Endpoint:** `https://cloud.example.com/public.php/webdav/`
- **Username:** the share token (the random part of the share link,
  e.g. `https://cloud.example.com/s/AbCdEf12345` → `AbCdEf12345`)
- **Password:** the share's link password (empty if the link has none)
- The share must have **"Allows editing"** enabled for `PUT` to work.
- Nextcloud requires the header `X-Requested-With: XMLHttpRequest` for non-GET
  requests (`PROPFIND`, `PUT`) to the public DAV endpoint, *unless* outgoing
  server-to-server sharing is enabled on the instance. Without it you get
  `403` despite correct credentials.

The CORS configuration above covers `public.php` as well (see the rewrite
condition and nginx location).

---

## 7. Credentials and URLs

- **URL for a user account** (current Nextcloud):
  `https://cloud.example.com/remote.php/dav/files/USERNAME/ScoreGrid/`
  (the legacy `remote.php/webdav/` is deprecated)
- **Use an app password**, not the login password:
  Nextcloud → *Settings → Security → Devices & sessions → Create new app
  password*. Required when 2FA is enabled, and safer to store in the app.

---

## 8. Verifying the setup

```bash
# 1. Preflight — expect HTTP 204 with Access-Control-Allow-Origin present
#    and NO www-authenticate header
curl -i --http2 -X OPTIONS "https://cloud.example.com/remote.php/dav/" \
  -H "Origin: https://schmaller.github.io" \
  -H "Access-Control-Request-Method: PROPFIND" \
  -H "Access-Control-Request-Headers: authorization,depth"

# 2. Non-allowlisted origin — expect NO Access-Control-* headers
curl -i -X OPTIONS "https://cloud.example.com/remote.php/dav/" \
  -H "Origin: https://evil.example.com" \
  -H "Access-Control-Request-Method: PROPFIND"

# 3. Real request — response must also carry Access-Control-Allow-Origin
#    and Access-Control-Expose-Headers: ETag
curl -i -u username:app-password -X PROPFIND \
  "https://cloud.example.com/remote.php/dav/files/username/" \
  -H "Origin: https://schmaller.github.io" \
  -H "Depth: 1" -H "Content-Type: application/xml" \
  --data-binary '<?xml version="1.0"?><d:propfind xmlns:d="DAV:"><d:prop><d:getetag/></d:prop></d:propfind>'
```

Run the same checks against `public.php/webdav/` when using a public share.

For debugging the rewrite rules temporarily:

```apache
LogLevel alert rewrite:trace3
```

(very verbose — remove afterwards), then watch the Apache error log while
re-running the preflight curl.
