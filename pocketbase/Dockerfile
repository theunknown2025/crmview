FROM alpine:3.21

ARG PB_VERSION=0.40.6

RUN apk add --no-cache ca-certificates unzip wget \
  && wget -O /tmp/pocketbase.zip \
    "https://github.com/pocketbase/pocketbase/releases/download/v${PB_VERSION}/pocketbase_${PB_VERSION}_linux_amd64.zip" \
  && unzip /tmp/pocketbase.zip -d /pb \
  && rm /tmp/pocketbase.zip \
  && chmod +x /pb/pocketbase \
  && apk del unzip wget

WORKDIR /pb

COPY pb_hooks /pb/pb_hooks
COPY pb_migrations /pb/pb_migrations
COPY docker-start.sh /pb/docker-start.sh

RUN chmod +x /pb/docker-start.sh \
  && mkdir -p /pb/pb_data

EXPOSE 10000

CMD ["/pb/docker-start.sh"]
