#!/usr/bin/env bash
# Cai Nginx, tao site config reverse-proxy backend PM2 + serve frontend build
# tinh, nghe HTTP thuan tren HTTP_PORT (80 - port THAT tren VPS). KHONG cai
# certbot/SSL o day - VPS nay nam sau NAT/firewall trung tam cua HCMUE
# (ben ngoai vao qua port 2464, NAT forward vao 80), TLS terminate ben ngoai
# (xem giai thich day du trong 00-config.sh).
# Chay: sudo bash 05-install-nginx.sh
# Ghi DE file site: sinh lai CA block NLS (default_server) LAN block Cong don vi (DOMAIN_CONG_DON_VI) tu 00-config.sh.
# KHONG sua tay file site tren VPS - sua o day roi chay lai. File cu duoc sao luu; nginx -t loi thi tu khoi phuc.
set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")"
source ./00-config.sh

if [ "$(id -u)" -ne 0 ]; then
  echo "Can chay bang sudo/root: sudo bash 05-install-nginx.sh" >&2
  exit 1
fi

if [ "$DOMAIN" = "your-domain.com" ]; then
  echo "Chua sua DOMAIN trong 00-config.sh, dung lai." >&2
  exit 1
fi

echo "==> Cai Nginx"
apt-get install -y nginx

# Serve tu WEB_ROOT (vd. /var/www/boiduongnls), KHONG phai thang trong
# ${APP_DIR} (nam trong /home/<user>) - xem giai thich trong 00-config.sh
# (home dir mac dinh 750, www-data khong traverse vao duoc -> loi 500).
FRONTEND_DIST="${WEB_ROOT}"
SITE_CONF="/etc/nginx/sites-available/${DOMAIN}"
DOMAIN_CONG_DON_VI="${DOMAIN_CONG_DON_VI:-}"

# Sao luu ngoai sites-enabled (chi symlink trong sites-enabled duoc nap) de khoi phuc khi nginx -t loi.
SAO_LUU=""
if [ -f "$SITE_CONF" ]; then
  if [ -z "$DOMAIN_CONG_DON_VI" ] && [ "$(grep -c 'server_name' "$SITE_CONF")" -gt 1 ]; then
    echo "LOI: file site dang co nhieu server block nhung DOMAIN_CONG_DON_VI trong 00-config.sh trong -" >&2
    echo "     chay tiep se XOA block ten mien thu hai. Dat DOMAIN_CONG_DON_VI roi chay lai." >&2
    exit 1
  fi
  SAO_LUU="${SITE_CONF}.bak-05-$(date +%F-%H%M%S)"
  cp "$SITE_CONF" "$SAO_LUU"
  echo "==> Sao luu cau hinh cu: ${SAO_LUU}"
fi

echo "==> Ghi cau hinh site ${SITE_CONF} (nghe port ${HTTP_PORT})"
cat > "$SITE_CONF" <<EOF
# SINH BOI scripts/vps/05-install-nginx.sh - KHONG sua tay (chay lai script se ghi de).
server {
    # default_server: Host la (IP, ten mien chua khai) van vao trang NLS nhu truoc.
    listen ${HTTP_PORT} default_server;
    listen [::]:${HTTP_PORT} default_server;
    server_name ${DOMAIN};

    root ${FRONTEND_DIST};
    index index.html;

    # HSTS (xem HSTS_MAX_AGE trong 00-config.sh). TLS terminate o cong HCMUE,
    # header nay di kem moi response HTTPS toi trinh duyet. "always" de ap ca
    # response loi. Location nao co add_header rieng KHONG ke thua dong nay —
    # phai lap lai trong location do (xem khoi file tinh ben duoi).
    add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE}" always;

    # Backend NestJS (khong co global prefix - xem backend/src/*.controller.ts)
    # /api la Swagger docs; cac path con lai la route API that su.
    # THEM CONTROLLER MOI -> them prefix vao day roi chay lai script nay (06-deploy.sh co canh bao neu thieu;
    # backend/src/nginx-prefix.spec.ts bat loi nay ngay khi chay test). Prefix API KHONG duoc trung route
    # trang frontend (vd. /ho-tro la trang -> API nguoi ho tro dung /ho-tro-hoc-vien).
    location ~ ^/(api|auth|hoc-vien|khoa-boi-duong|dot-xac-nhan|thong-bao|danh-muc|nguoi-dung|bao-cao|import|validate|lop|dang-ky-hoc|yeu-cau-ho-tro|cau-hinh-khao-sat|sso|ho-tro-hoc-vien|diem-hoc|giang-vien|ho-tro-giang-vien|bang-kiem|cong-giang-vien|van-hanh|thong-ke|lich-hoc|doi-buoi-hoc|cong-don-vi) {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        # Reverse proxy trung tam terminate TLS truoc khi forward ve day -
        # neu no gui sẵn X-Forwarded-Proto thi giu nguyen, khong ep thanh http.
        proxy_set_header X-Forwarded-Proto \$http_x_forwarded_proto;
    }

    # SPA React: moi route khong khop file tinh deu tra ve index.html
    location / {
        try_files \$uri \$uri/ /index.html;
    }

    # index.html luon phai kiem tra lai (no-cache) de nhan ban deploy moi; asset hash thi cache lau.
    # add_header o day khong ke thua cua server -> lap lai HSTS.
    location = /index.html {
        add_header Cache-Control "no-cache" always;
        add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE}" always;
    }

    # Cong don vi TAM o tien to /cdv cua cung ten mien (ADR 0015 T7, khi chua co ten mien thu hai). Chi co tac dung khi
    # frontend build voi VITE_CONG_DON_VI_DUONG_DAN=/cdv; khong bat thi /cdv/... chi ra trang 404 cua SPA nhu truoc.
    # "cdv" KHONG duoc la tien to cua/trung prefix API o tren (location ~ ^/(...) khong neo cuoi) - nginx-prefix.spec.ts kiem.
    # absolute_redirect off: Location tuong doi, khong bi doi thanh http:// (TLS terminate o proxy HCMUE).
    location = /cdv {
        absolute_redirect off;
        return 301 /cdv/;
    }

    location /cdv/ {
        try_files \$uri /cong-don-vi.html;
    }

    location = /cong-don-vi.html {
        add_header Cache-Control "no-cache" always;
        add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE}" always;
    }

    location ~* \.(js|css|svg|png|jpg|jpeg|gif|ico|woff2?)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE}" always;
    }
}
EOF

# Ten mien rieng cua Cong don vi (ADR 0015 T7, runbook docs/deploy/2026-12-01-ten-mien-hopdongboiduong.md).
# Frontend chon cong theo hostname (VITE_CONG_DON_VI_HOSTNAME) -> phai khop DOMAIN_CONG_DON_VI.
# Danh sach prefix API PHAI giong het block NLS (backend/src/nginx-prefix.spec.ts kiem).
if [ -n "$DOMAIN_CONG_DON_VI" ]; then
  echo "==> Them server block Cong don vi: ${DOMAIN_CONG_DON_VI}"
  cat >> "$SITE_CONF" <<EOF

server {
    listen ${HTTP_PORT};
    listen [::]:${HTTP_PORT};
    server_name ${DOMAIN_CONG_DON_VI};

    root ${FRONTEND_DIST};
    index cong-don-vi.html;
    add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE}" always;

    location ~ ^/(api|auth|hoc-vien|khoa-boi-duong|dot-xac-nhan|thong-bao|danh-muc|nguoi-dung|bao-cao|import|validate|lop|dang-ky-hoc|yeu-cau-ho-tro|cau-hinh-khao-sat|sso|ho-tro-hoc-vien|diem-hoc|giang-vien|ho-tro-giang-vien|bang-kiem|cong-giang-vien|van-hanh|thong-ke|lich-hoc|doi-buoi-hoc|cong-don-vi) {
        proxy_pass http://127.0.0.1:${BACKEND_PORT};
        proxy_http_version 1.1;
        proxy_set_header Host \$host;
        proxy_set_header X-Real-IP \$remote_addr;
        proxy_set_header X-Forwarded-For \$proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto \$http_x_forwarded_proto;
    }

    # SPA: route khong khop file tinh -> entry Cong don vi (khong co \$uri/ de / khong roi vao index.html cua NLS).
    location / {
        try_files \$uri /cong-don-vi.html;
    }

    location = /cong-don-vi.html {
        add_header Cache-Control "no-cache" always;
        add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE}" always;
    }

    location ~* \.(js|css|svg|png|jpg|jpeg|gif|ico|woff2?)$ {
        expires 30d;
        add_header Cache-Control "public, immutable";
        add_header Strict-Transport-Security "max-age=${HSTS_MAX_AGE}" always;
    }
}
EOF
fi

ln -sf "$SITE_CONF" "/etc/nginx/sites-enabled/${DOMAIN}"
rm -f /etc/nginx/sites-enabled/default

mkdir -p "$FRONTEND_DIST"
if [ ! -f "${FRONTEND_DIST}/index.html" ]; then
  echo "<html><body>Dang trien khai...</body></html>" > "${FRONTEND_DIST}/index.html"
fi
# Script nay chay sudo/root nen WEB_ROOT vua tao bi root so huu - tra ve
# APP_USER de 06-deploy.sh (chay KHONG sudo) copy build moi vao duoc ma
# khong can quyen sudo rieng.
chown -R "${APP_USER}:${APP_USER}" "${WEB_ROOT}"
chown -R "${APP_USER}:${APP_USER}" "${APP_DIR}" 2>/dev/null || true

if ! nginx -t; then
  if [ -n "$SAO_LUU" ]; then
    echo "LOI: nginx -t that bai - khoi phuc ${SAO_LUU}, KHONG reload." >&2
    cp "$SAO_LUU" "$SITE_CONF"
  fi
  exit 1
fi
systemctl reload nginx
systemctl enable nginx

echo "==> Xong buoc 05. Site noi bo: http://127.0.0.1:${HTTP_PORT} (public qua reverse proxy: https://${DOMAIN})"
if [ -n "$DOMAIN_CONG_DON_VI" ]; then
  echo "    Cong don vi: https://${DOMAIN_CONG_DON_VI} (kiem: curl -s -H 'Host: ${DOMAIN_CONG_DON_VI}' http://127.0.0.1/ | grep -o '<title>[^<]*')"
fi
