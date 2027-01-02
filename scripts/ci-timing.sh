# POSIX shell helper. Timings are coarse elapsed wall seconds, not CPU time.
# Run the command normally (not as an if-condition) so errexit inside shell
# functions remains effective. EXIT logs both successful and failed phases.
ci_phase() (
 phase=$1
 shift
 start=$(date +%s)
 trap 'status=$?; end=$(date +%s); elapsed=$((end-start));
  printf "WOOD_CI_PHASE name=%s elapsed_s=%s status=%s\n" "$phase" "$elapsed" "$status" >&2
  exit "$status"' 0
 "$@"
)
