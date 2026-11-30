#!/usr/bin/env bats

refute() {
    if "$@"; then
        return 1
    fi
}

setup() {
    SCRIPT="$BATS_TEST_DIRNAME/../update.sh"
    export APP_DIR="$BATS_TEST_TMPDIR/app" RUN_DIR="$BATS_TEST_TMPDIR/run" STUB="$BATS_TEST_TMPDIR/stub"
    export LOG="$BATS_TEST_TMPDIR/log"
    mkdir -p "$APP_DIR" "$RUN_DIR/lock" "$STUB/bin" "$STUB/release"
    export PATH="$STUB/bin:$PATH"

    cat >"$STUB/bin/docker" <<'DOCKER'
#!/usr/bin/env bash
echo "docker $*" >>"$LOG"
case "$*" in
    'compose config --images')
        echo ghcr.io/cerbrus/barcodescanner-app:latest
        echo ghcr.io/cerbrus/barcodescanner-agent:latest
        ;;
    'image inspect --format {{range .Config.Env}}{{println .}}{{end}} ghcr.io/cerbrus/barcodescanner-app:latest')
        printf 'PATH=/usr/bin\nAPP_VERSION=%s\n' "$(cat "$STUB/version")"
        ;;
    'image inspect --format {{join .RepoDigests " "}} '*) echo "${*##* }@$(cat "$STUB/local-digest")" ;;
    'compose --ansi never --progress plain --dry-run up -d --remove-orphans') cat "$STUB/containers" ;;
    'compose pull --quiet')
        if [ -f "$STUB/version-after-pull" ]; then
            cp "$STUB/version-after-pull" "$STUB/version"
        fi
        cp "$STUB/remote-digest" "$STUB/local-digest"
        ;;
    'compose up -d --remove-orphans' | 'image prune -f') ;;
    *) exit 1 ;;
esac
DOCKER

    cat >"$STUB/bin/curl" <<'CURL'
#!/usr/bin/env bash
output='' url=''
while [ $# -gt 0 ]; do
    case $1 in
        -o) output=$2; shift ;;
        https://*) url=$1 ;;
    esac
    shift
done
echo "curl $url" >>"$LOG"
case $url in
    https://ghcr.io/token*) echo '{"token":"t"}' ;;
    https://ghcr.io/v2/*) printf 'HTTP/2 200\r\ndocker-content-digest: %s\r\n' "$(cat "$STUB/remote-digest")" ;;
    https://raw.githubusercontent.com/Cerbrus/www-nodejs-barcodescanner/*)
        source="$STUB/release/${url#https://raw.githubusercontent.com/Cerbrus/www-nodejs-barcodescanner/}"
        [ -f "$source" ] || exit 22
        cp "$source" "$output"
        ;;
    *) exit 6 ;;
esac
CURL

    printf '#!/usr/bin/env bash\nexit 0\n' >"$STUB/bin/flock"
    chmod +x "$STUB/bin/docker" "$STUB/bin/curl" "$STUB/bin/flock"

    printf 'services: {}\n' >"$APP_DIR/docker-compose.yml"
    cp "$SCRIPT" "$APP_DIR/update.sh"
    printf '#!/usr/bin/env bash\necho "firewall applied" >>"$LOG"\n' >"$APP_DIR/firewall.sh"
    printf '#!/usr/bin/env bash\n' >"$APP_DIR/backup.sh"
    chmod +x "$APP_DIR"/*.sh

    echo 1.2.3 >"$STUB/version"
    echo sha256:aaa >"$STUB/local-digest"
    echo sha256:aaa >"$STUB/remote-digest"
    echo ' Container app Running' >"$STUB/containers"
}

release() {
    mkdir -p "$STUB/release/v$1/deployment"
    cp "$APP_DIR"/docker-compose.yml "$APP_DIR"/*.sh "$STUB/release/v$1/deployment/"
}

@test "with nothing new it fetches the files of the image's version, pulls nothing and applies the firewall" {
    release 1.2.3

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    grep -qx 'curl https://raw.githubusercontent.com/Cerbrus/www-nodejs-barcodescanner/v1.2.3/deployment/docker-compose.yml' "$LOG"
    refute grep -q '/master/' "$LOG"
    refute grep -q 'docker compose pull' "$LOG"
    refute grep -q 'docker compose up' "$LOG"
    grep -qx 'firewall applied' "$LOG"
}

@test "a changed compose file of the same version restarts the containers" {
    release 1.2.3
    printf 'services: {changed: {}}\n' >"$STUB/release/v1.2.3/deployment/docker-compose.yml"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(cat "$APP_DIR/docker-compose.yml")" = 'services: {changed: {}}' ]
    grep -qx 'docker compose up -d --remove-orphans' "$LOG"
}

@test "a new image is pulled first, then the files of its version are fetched, then the containers restart" {
    release 1.2.3
    release 1.2.4
    printf 'services: {new: {}}\n' >"$STUB/release/v1.2.4/deployment/docker-compose.yml"
    echo sha256:bbb >"$STUB/remote-digest"
    echo 1.2.4 >"$STUB/version-after-pull"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(cat "$APP_DIR/docker-compose.yml")" = 'services: {new: {}}' ]
    pull=$(grep -n 'docker compose pull' "$LOG" | cut -d: -f1)
    fetch=$(grep -n 'v1.2.4/deployment/docker-compose.yml' "$LOG" | cut -d: -f1)
    up=$(grep -n 'docker compose up' "$LOG" | cut -d: -f1)
    [ "$pull" -lt "$fetch" ]
    [ "$fetch" -lt "$up" ]
}

@test "a fetched script that does not parse is not installed" {
    release 1.2.3
    printf '#!/usr/bin/env bash\nif then\n' >"$STUB/release/v1.2.3/deployment/update.sh"
    printf '#!/usr/bin/env bash\necho "new backup"\n' >"$STUB/release/v1.2.3/deployment/backup.sh"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    cmp -s "$SCRIPT" "$APP_DIR/update.sh"
    grep -q 'new backup' "$APP_DIR/backup.sh"
    [ -x "$APP_DIR/backup.sh" ]
    [[ "$output" == *'update.sh of 1.2.3 does not parse'* ]]
}

@test "an image without a published version keeps the deployment files" {
    echo dev >"$STUB/version"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    refute grep -q raw.githubusercontent.com "$LOG"
    [[ "$output" == *'carries no published version'* ]]
}

@test "a version whose tag is not there yet keeps the current files" {
    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(cat "$APP_DIR/docker-compose.yml")" = 'services: {}' ]
    [[ "$output" == *'could not fetch the compose file of 1.2.3'* ]]
    refute grep -q 'docker compose up' "$LOG"
}

@test "a container that is not running is started" {
    release 1.2.3
    echo ' Container app Recreate' >"$STUB/containers"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    grep -qx 'docker compose up -d --remove-orphans' "$LOG"
}
