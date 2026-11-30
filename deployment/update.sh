#!/usr/bin/env bash
# Pulls the compose file and images of the published version and restarts what changed.
# Run by barcodescanner-update.timer every minute; safe to run by hand.
# The deployment files come from the git tag of the version the app image carries, so they change
# only with a published, checked build. They go to memory and are copied to the disk only when they
# changed and, for a script, when it parses. Each run asks the registry for the digest of every image
# and asks Compose what a restart would change. It stops there, after a look at the firewall rule,
# when the images on this machine are the registry's, Compose would leave every container running,
# and the compose file is unchanged.
set -euo pipefail

APP_DIR=${APP_DIR:-/opt/barcodescanner}
RUN_DIR=${RUN_DIR:-/run}
REPO_RAW=https://raw.githubusercontent.com/Cerbrus/www-nodejs-barcodescanner
APP_IMAGE=ghcr.io/cerbrus/barcodescanner-app
VERSION_PATTERN='^[0-9]+\.[0-9]+\.[0-9]+$'
MANIFEST_TYPES=(
    application/vnd.oci.image.index.v1+json
    application/vnd.docker.distribution.manifest.list.v2+json
    application/vnd.oci.image.manifest.v1+json
    application/vnd.docker.distribution.manifest.v2+json
)

image_version() {
    local image
    image=$(docker compose config --images 2>/dev/null | grep -m1 "^$APP_IMAGE:" || true)
    [ -n "$image" ] || return 0
    docker image inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$image" 2>/dev/null |
        sed -n 's/^APP_VERSION=//p' | head -1 || true
}

replace_if_changed() {
    local version=$1 file=$2
    curl -fsSL -o "$fetched/$file" "$REPO_RAW/v$version/deployment/$file" || return 2
    if cmp -s "$fetched/$file" "$file"; then
        return 1
    fi
    if [[ "$file" == *.sh ]] && ! bash -n "$fetched/$file"; then
        echo "$file of $version does not parse, keeping the current one" >&2
        return 2
    fi
    cp "$fetched/$file" "$file.new" || return 2
    if [[ "$file" == *.sh ]]; then
        chmod +x "$file.new" || return 2
    fi
    mv "$file.new" "$file" || return 2
}

fetch_files() {
    local version=$1 status=0
    if [[ ! "$version" =~ $VERSION_PATTERN ]]; then
        echo "the app image carries no published version, keeping the deployment files" >&2
        return 0
    fi
    replace_if_changed "$version" docker-compose.yml || status=$?
    case $status in
        0) compose_changed=1 ;;
        2) echo "could not fetch the compose file of $version, keeping the current one" >&2 ;;
    esac
    for script in update.sh firewall.sh backup.sh; do
        replace_if_changed "$version" "$script" || true
    done
}

apply_firewall() {
    if [ -x firewall.sh ]; then
        ./firewall.sh
    fi
}

remote_digest() {
    local image=$1 repository tag token accept=()
    repository=${image#ghcr.io/}
    tag=${repository##*:}
    repository=${repository%:*}
    token=$(curl -fsS "https://ghcr.io/token?scope=repository:$repository:pull" | sed -n 's/.*"token":"\([^"]*\)".*/\1/p')
    for type in "${MANIFEST_TYPES[@]}"; do
        accept+=(-H "Accept: $type")
    done
    curl -fsSI -H "Authorization: Bearer $token" "${accept[@]}" "https://ghcr.io/v2/$repository/manifests/$tag" |
        tr -d '\r' | sed -n 's/^docker-content-digest: *//Ip'
}

images_current() {
    local images image remote local_digests
    images=$(docker compose config --images 2>/dev/null) || return 1
    [ -n "$images" ] || return 1
    while read -r image; do
        [[ "$image" == ghcr.io/* ]] || return 1
        remote=$(remote_digest "$image" || true)
        local_digests=$(docker image inspect --format '{{join .RepoDigests " "}}' "$image" 2>/dev/null || true)
        if [ -z "$remote" ] || [[ " $local_digests " != *"@$remote "* ]]; then
            return 1
        fi
    done <<<"$images"
}

containers_current() {
    local plan
    plan=$(docker compose --ansi never --progress plain --dry-run up -d --remove-orphans 2>&1) || return 1
    [ -n "$plan" ] || return 1
    ! grep -qv ' Running *$' <<<"$plan"
}

main() {
    local version pulled
    cd "$APP_DIR"
    fetched=$(mktemp -d "$RUN_DIR/barcodescanner-update.XXXXXX")
    trap 'rm -rf "$fetched"' EXIT
    compose_changed=0

    version=$(image_version)
    fetch_files "$version"

    if [ "$compose_changed" -eq 0 ] && images_current && containers_current; then
        apply_firewall
        return 0
    fi

    exec 9>"$RUN_DIR/lock/docker-update.lock"
    if ! flock -w 600 9; then
        echo "another updater on this machine held the Docker lock for ten minutes; trying again next time" >&2
        return 0
    fi

    docker compose pull --quiet
    pulled=$(image_version)
    if [ "$pulled" != "$version" ]; then
        fetch_files "$pulled"
    fi
    docker compose up -d --remove-orphans
    docker image prune -f >/dev/null

    apply_firewall
}

if [ "${BASH_SOURCE[0]}" = "$0" ]; then
    main "$@"
fi
