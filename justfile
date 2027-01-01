set positional-arguments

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

test *args:
    ./scripts/wood test "$@"

build:
    ./scripts/wood build

run *args:
    ./scripts/wood run "$@"

bench:
    ./scripts/wood bench

size *args:
    ./scripts/size "$@"

contracts:
    ./scripts/wood contracts

wode-reference:
    ./scripts/verify-wode-reference.sh pkg/api/openai/fixtures

wasm:
    ./scripts/wood wasm-test

wasm-test: wasm

clean:
    ./scripts/wood clean

ci:
    ./scripts/wood ci
