#!/bin/sh
# Copies the live database to a private storage bucket. Railway runs this once a day.
# Stops at the first problem, so old backups are only deleted after a new one is safely saved.
set -eu

KEEP_DAYS=30
name="fitness-$(date -u +%Y-%m-%d-%H%M%S).dump"
file="/tmp/$name"

# How rclone, the upload tool, reaches the bucket. The values come from Railway, never from git.
export RCLONE_CONFIG_BUCKET_TYPE=s3
export RCLONE_CONFIG_BUCKET_PROVIDER=Other
export RCLONE_CONFIG_BUCKET_ENDPOINT="$BUCKET_ENDPOINT"
export RCLONE_CONFIG_BUCKET_REGION="$BUCKET_REGION"
export RCLONE_CONFIG_BUCKET_ACCESS_KEY_ID="$BUCKET_ACCESS_KEY_ID"
export RCLONE_CONFIG_BUCKET_SECRET_ACCESS_KEY="$BUCKET_SECRET_ACCESS_KEY"
export RCLONE_CONFIG_BUCKET_FORCE_PATH_STYLE=false # Railway puts the bucket name at the front of the address
export RCLONE_S3_NO_CHECK_BUCKET=true # the bucket already exists, so don't try to create it
folder="bucket:$BUCKET_NAME/daily"

echo "1. Copying the database"
pg_dump --format=custom --no-owner --no-privileges --file="$file" "$DATABASE_URL"

echo "2. Checking that the copy is readable and has every table"
contents=$(pg_restore --list "$file")
for table in exercise exercisesecondarymuscle workout set_entry; do
    if ! echo "$contents" | grep -q "TABLE DATA public $table "; then
        echo "The backup is missing the $table table" >&2
        exit 1
    fi
done

echo "3. Uploading $name"
rclone copyto "$file" "$folder/$name"
# Download it again and compare, so we know the saved copy is complete
rclone copyto "$folder/$name" "$file.check"
cmp "$file" "$file.check"

echo "4. Deleting backups older than $KEEP_DAYS days"
rclone delete "$folder" --min-age "${KEEP_DAYS}d" --include "fitness-*.dump"

echo "Done. Backups in the bucket:"
rclone lsl "$folder"
