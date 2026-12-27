#!/bin/bash
set -euo pipefail

service=${1:-}
root="services/$service/dist"
case "$service" in
  docs) config=ci/docker/docs/nginx.conf; root=services/docs/public ;;
  www) config=ci/config/nginx/default.conf ;;
  exp) config=ci/docker/exp/nginx.conf ;;
  *) echo "Usage: $0 www|exp|docs" >&2; exit 2 ;;
esac

mounts=(
  --mount "type=bind,src=$PWD/$config,dst=/etc/nginx/conf.d/default.conf,readonly"
  --mount "type=bind,src=$PWD/$root,dst=/usr/share/nginx/html,readonly"
)
docker run --rm "${mounts[@]}" nginx:alpine nginx -t
container=$(docker run --detach --publish 127.0.0.1::80 "${mounts[@]}" nginx:alpine)
trap 'docker rm -f "$container" > /dev/null' EXIT
origin="http://$(docker port "$container" 80/tcp)"
curl --silent --show-error --retry 5 --retry-all-errors --retry-delay 1 -o /dev/null "$origin/"
node ci/scripts/check-routing.mjs "$service" "$origin"
