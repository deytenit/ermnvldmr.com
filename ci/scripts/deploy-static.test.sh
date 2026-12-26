#!/bin/bash
set -euo pipefail

script="$PWD/ci/scripts/deploy-static.sh"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cd "$work"
mkdir -p bin services/static/dist/static/js services/static/dist/static/css
printf 'page' > services/static/dist/index.html
printf 'error' > services/static/dist/error.html
printf 'script' > services/static/dist/static/js/index.abc12345.js
printf 'style' > services/static/dist/static/css/error.abc12345.css

cat > bin/aws <<'AWS'
#!/bin/bash
set -eu
case "$*" in
  '--version'|'configure set default.s3.max_concurrent_requests 1') exit 0 ;;
esac
if [[ "$AWS_DEFAULT_REGION" != test-region ||
      "$AWS_REQUEST_CHECKSUM_CALCULATION" != when_required ||
      "$AWS_RESPONSE_CHECKSUM_VALIDATION" != when_required ]]; then
  echo 'bad environment' >> calls
  exit 2
fi
case "$*" in
  's3 sync services/static/dist/ s3://test-bucket/ --endpoint-url=https://example.invalid --cache-control max-age=300 --exclude *.html')
    phase=assets
    failures=$ASSET_FAILURES ;;
  's3 cp services/static/dist/ s3://test-bucket/ --endpoint-url=https://example.invalid --cache-control max-age=300 --recursive --exclude * --include *.html')
    phase=html
    failures=$HTML_FAILURES ;;
  *)
    echo "unexpected $*" >> calls
    exit 2 ;;
esac
echo "$phase" >> calls
attempt=0
while read -r call; do
  if [[ "$call" == "$phase" ]]; then attempt=$((attempt + 1)); fi
done < calls
[[ "$attempt" -gt "$failures" ]]
AWS

cat > bin/sleep <<'SLEEP'
#!/bin/bash
exit 0
SLEEP
chmod +x bin/aws bin/sleep

check_deployment() {
  local asset_failures=$1 html_failures=$2 expected_status=$3 expected_calls=$4
  local status=0
  : > calls
  PATH="$PWD/bin" S3_BUCKET=test-bucket AWS_REGION=test-region \
    S3_ENDPOINT_URL=https://example.invalid/ \
    ASSET_FAILURES="$asset_failures" HTML_FAILURES="$html_failures" \
    /bin/bash "$script" > run.log 2>&1 || status=$?
  if [[ "$status" != "$expected_status" || "$(<calls)" != "$expected_calls" ]]; then
    cat run.log calls >&2
    echo "status $status, expected $expected_status and $expected_calls" >&2
    exit 1
  fi
}

check_deployment 0 0 0 $'assets\nhtml'
check_deployment 2 1 0 $'assets\nassets\nassets\nhtml\nhtml'
check_deployment 5 0 1 $'assets\nassets\nassets\nassets\nassets'
check_deployment 0 5 1 $'assets\nhtml\nhtml\nhtml\nhtml\nhtml'
: > services/static/dist/error.html
check_deployment 0 0 1 ''
