#!/bin/bash
set -euo pipefail

work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
cat > "$work/git" <<'GIT'
#!/bin/bash
set -euo pipefail
[[ "$1" == push && "$2" == ssh://git@git.ermnvldmr.com:22222/deytenit/test.git ]]
[[ "$3" == "$EXPECTED_REF" && -z "${GIT_WRITE_KEY:-}" ]]

config=$(sh -c "$GIT_SSH_COMMAND -G -F /dev/null -p 22222 git@git.ermnvldmr.com")
grep -Fx 'hostname git.ermnvldmr.com' <<< "$config" || {
    grep '^hostname ' <<< "$config" >&2
    exit 1
}
grep -Fx 'hostkeyalgorithms ssh-ed25519' <<< "$config"
grep -Ex 'stricthostkeychecking (true|yes)' <<< "$config"
known=$(sed -n 's/^userknownhostsfile //p' <<< "$config")
ssh-keygen -F '[git.ermnvldmr.com]:22222' -f "$known" >/dev/null
GIT
chmod +x "$work/git"

for ref in HEAD:next refs/tags/services/exp/2026.12.1; do
    PATH="$work:$PATH" GITHUB_REPOSITORY=deytenit/test GIT_WRITE_KEY=test EXPECTED_REF="$ref" \
        python3 ci/scripts/git_write.py "$ref"
done
