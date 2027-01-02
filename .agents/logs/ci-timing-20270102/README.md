# CI phase timing

Actual GitHub Actions run 53295335031 (main 6f11a66), retrieved from the
public jobs API on 2027-01-02:

| Job | Wall seconds | Verify clean checkout step |
| --- | ---: | ---: |
| Ubuntu 24.04 | 670 | 584 |
| macOS 15 | 953 | 881 |
| Publish develop | 13 | not applicable |

Both platform jobs and publish succeeded. Linux native localhost HTTP
check was 10 seconds and real Chromium integration 20 seconds. Runner
queue time is not included. This is one observed run, not a causal
measurement of a specific cache or compiler optimization.

Most time is hidden inside a single clean-checkout step, so record
coarse phase-separated wall seconds in stderr without changing any
existing gates or selecting fewer targets. The POSIX wrapper executes
the original command/function under normal errexit semantics in a
subshell and logs success/failure, without mixing log lines into
machine-readable stdout. The self-test checks a function with a failure
followed by a sentinel: exit 1 and no sentinel are required, rather
than masking failures. Actual hosted phase measurements require a
subsequent CI run. Do not compare canceled/skipped jobs to successful ones.
