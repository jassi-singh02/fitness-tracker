# The daily backup job. The Postgres version has to match the live database or be newer.
FROM postgres:18-alpine
RUN apk add --no-cache rclone
COPY backup.sh /backup.sh
USER postgres
ENTRYPOINT []
CMD ["/backup.sh"]
