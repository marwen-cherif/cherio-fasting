FROM rust:1-slim-trixie AS build
WORKDIR /src
COPY . .
RUN cargo build --release --locked --bin cherio-server

# distroless/cc: glibc and CA certificates (to fetch Zitadel's JWKS over HTTPS), nothing else.
FROM gcr.io/distroless/cc-debian13:nonroot
COPY --from=build /src/target/release/cherio-server /cherio-server
EXPOSE 8080
ENTRYPOINT ["/cherio-server"]
