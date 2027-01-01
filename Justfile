default:
    @just --list

bootstrap:
    ./scripts/bootstrap --wasmtime

doctor:
    ./scripts/wood doctor

check:
    ./scripts/wood check

lint:
    ./scripts/wood lint

test:
    ./scripts/wood test

build:
    ./scripts/wood build

run *args:
    ./scripts/wood run {{args}}

bench:
    ./scripts/wood bench

contracts:
    ./scripts/wood contracts

wasm:
    ./scripts/wood wasm-test

clean:
    ./scripts/wood clean

ci:
    ./scripts/wood ci
