FROM node:22.14.0-bookworm-slim AS dev

ARG UID=1000
RUN userdel node && useradd test --uid ${UID} -l --create-home && mkdir /client && chown test /client

WORKDIR /client
USER test
