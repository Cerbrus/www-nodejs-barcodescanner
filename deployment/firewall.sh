#!/usr/bin/env bash
# Limits the app's published port to the addresses in ALLOWED_SOURCE (the reverse proxy).
# Reads ALLOWED_SOURCE and APP_PORT from .env. An empty ALLOWED_SOURCE removes the limit.
# Run at boot by barcodescanner-firewall.service and by every run of the updater; safe to run by hand.
set -Eeuo pipefail

APP_DIR=${APP_DIR:-/opt/barcodescanner}
RUN_DIR=${RUN_DIR:-/run}
CHAIN=BARCODESCANNER
NEW=$CHAIN-NEW
CLOSED=$CHAIN-CLOSED
STATE=$RUN_DIR/barcodescanner-firewall.state
FAILED=$RUN_DIR/barcodescanner-firewall.failed

setting() {
    grep -E "^$1=" "$APP_DIR/.env" 2>/dev/null | tail -1 | cut -d= -f2- || true
}

PORT=$(setting APP_PORT)
PORT=${PORT:-3020}
ALLOWED=$(setting ALLOWED_SOURCE)
WANTED="$PORT|$ALLOWED"

report() {
    local message=${2//\\/}
    message=${message//\"/}
    curl -fsS -m 5 -o /dev/null -X POST "http://127.0.0.1:$PORT/api/v1/logs" \
        -H 'Content-Type: application/json' -H "X-Agent-Token: $(setting AGENT_TOKEN)" \
        -d "{\"level\":\"$1\",\"message\":\"firewall: $message\"}" || true
}

jump_to() {
    echo -p tcp -m conntrack --ctorigdstport "$PORT" --ctdir ORIGINAL -j "$1"
}

has_jump() {
    # shellcheck disable=SC2046
    iptables -C DOCKER-USER $(jump_to "$1") 2>/dev/null
}

remove_chain() {
    iptables -S DOCKER-USER | { grep -- "-j $1\$" || true; } | sed 's/^-A/-D/' | while read -r rule; do
        # shellcheck disable=SC2086
        iptables $rule
    done
    iptables -F "$1" 2>/dev/null || true
    iptables -X "$1" 2>/dev/null || true
}

allow_this_machine() {
    iptables -A "$1" -i lo -j RETURN
    iptables -A "$1" -i docker0 -j RETURN
    iptables -A "$1" -i br+ -j RETURN
}

close_on_failure() {
    trap - ERR
    set +e
    if [ -n "$ALLOWED" ] && ! has_jump "$CHAIN" && ! has_jump "$NEW" && ! has_jump "$CLOSED"; then
        iptables -N "$CLOSED" 2>/dev/null
        iptables -F "$CLOSED"
        allow_this_machine "$CLOSED"
        iptables -A "$CLOSED" -j DROP
        # shellcheck disable=SC2046
        iptables -I DOCKER-USER $(jump_to "$CLOSED")
        echo "port $PORT closed to the network until the rules for $ALLOWED can be applied" >&2
    fi
    if [ ! -f "$FAILED" ] || [ "$(cat "$FAILED")" != "$WANTED" ]; then
        report error "rules for port $PORT and ALLOWED_SOURCE '$ALLOWED' failed at line $1 of firewall.sh, see journalctl -u barcodescanner-update"
        echo "$WANTED" > "$FAILED"
    fi
    exit 1
}

iptables -N DOCKER-USER 2>/dev/null || true

if [ -f "$STATE" ] && [ "$(cat "$STATE")" = "$WANTED" ]; then
    if [ -z "$ALLOWED" ] || has_jump "$CHAIN"; then
        exit 0
    fi
fi

trap 'close_on_failure $LINENO' ERR

remove_chain "$NEW"

if [ -n "$ALLOWED" ]; then
    iptables -N "$NEW"
    allow_this_machine "$NEW"
    for source in ${ALLOWED//,/ }; do
        iptables -A "$NEW" -s "$source" -j RETURN
    done
    iptables -A "$NEW" -j DROP
    # shellcheck disable=SC2046
    iptables -I DOCKER-USER $(jump_to "$NEW")
fi

remove_chain "$CHAIN"
remove_chain "$CLOSED"

if [ -n "$ALLOWED" ]; then
    iptables -E "$NEW" "$CHAIN"
    echo "port $PORT limited to: $ALLOWED"
else
    echo "port $PORT open to the whole network (ALLOWED_SOURCE is empty)"
fi

rm -f "$FAILED"
echo "$WANTED" > "$STATE"
