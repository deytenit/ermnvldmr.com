#!/bin/bash
set -e

echo "Deploying static service to S3..."

# Verify required environment variables
if [ -z "$S3_BUCKET" ]; then
    echo "Error: S3_BUCKET environment variable is not set"
    exit 1
fi

if [ -z "$AWS_REGION" ]; then
    echo "Error: AWS_REGION environment variable is not set"
    exit 1
fi

if [ -z "$S3_ENDPOINT_URL" ]; then
    echo "Error: S3_ENDPOINT_URL environment variable is not set"
    exit 1
fi

# Navigate to the dist directory
DIST_DIR="services/static/dist"

if [ ! -d "$DIST_DIR" ]; then
    echo "Error: Build directory $DIST_DIR does not exist"
    exit 1
fi

# Configure AWS region and disable default CRC checksums that break S3-compatible endpoints
export AWS_DEFAULT_REGION="$AWS_REGION"
export AWS_REQUEST_CHECKSUM_CALCULATION=when_required
export AWS_RESPONSE_CHECKSUM_VALIDATION=when_required
ENDPOINT_URL="${S3_ENDPOINT_URL%/}"

aws --version || true

# Set S3 max_concurrent_requests to 1 to prevent race conditions on S3-compatible endpoints
aws configure set default.s3.max_concurrent_requests 1

if [[ ! -s "$DIST_DIR/index.html" || ! -s "$DIST_DIR/error.html" || ! -d "$DIST_DIR/static" ]]; then
  echo "Error: incomplete static distribution" >&2
  exit 1
fi

upload_with_retry() {
  local phase=$1 operation=$2 attempt
  shift 2
  for attempt in 1 2 3 4 5; do
    echo "Attempt $attempt/5: uploading $phase..."
    if aws s3 "$operation" "$DIST_DIR/" "s3://$S3_BUCKET/" \
      --endpoint-url="$ENDPOINT_URL" \
      --cache-control "max-age=300" "$@"; then
      return 0
    fi
    if [[ "$attempt" -lt 5 ]]; then
      sleep $((attempt * 2))
    fi
  done
  echo "Error: failed to upload $phase after 5 attempts" >&2
  return 1
}

upload_with_retry assets sync --exclude '*.html' || exit 1
upload_with_retry html cp --recursive --exclude '*' --include '*.html' || exit 1
echo "Static files deployed successfully!"
