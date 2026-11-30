#!/usr/bin/env bats

refute() {
    if "$@"; then
        return 1
    fi
}

setup() {
    SCRIPT="$BATS_TEST_DIRNAME/../firewall.sh"
    export APP_DIR="$BATS_TEST_TMPDIR/app" RUN_DIR="$BATS_TEST_TMPDIR/run" CHAINS="$BATS_TEST_TMPDIR/chains"
    export CALLS="$BATS_TEST_TMPDIR/calls" REPORTS="$BATS_TEST_TMPDIR/reports"
    mkdir -p "$APP_DIR" "$RUN_DIR" "$CHAINS" "$BATS_TEST_TMPDIR/bin"
    export PATH="$BATS_TEST_TMPDIR/bin:$PATH"

    cat >"$BATS_TEST_TMPDIR/bin/iptables" <<'IPTABLES'
#!/usr/bin/env bash
echo "$*" >>"$CALLS"
action=$1 chain=$2
shift 2
file="$CHAINS/$chain"
rule="-A $chain${*:+ $*}"
valid_source() {
    [[ "$1" =~ ^([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})\.([0-9]{1,3})(/[0-9]{1,2})?$ ]] || return 1
    for octet in "${BASH_REMATCH[@]:1:4}"; do
        [ "$octet" -le 255 ] || return 1
    done
}
valid_rule() {
    while [ $# -gt 0 ]; do
        case $1 in
            -s) valid_source "$2" || return 1 ;;
            -j) case $2 in RETURN | DROP | ACCEPT) ;; *) [ -f "$CHAINS/$2" ] || return 1 ;; esac ;;
        esac
        shift
    done
}
case $action in
    -N) [ ! -f "$file" ] && : >"$file" ;;
    -F) [ -f "$file" ] && : >"$file" ;;
    -X) [ -f "$file" ] && [ ! -s "$file" ] && ! grep -qx -- ".* -j $chain" "$CHAINS"/* && rm "$file" ;;
    -A) [ -f "$file" ] && valid_rule "$@" && echo "$rule" >>"$file" ;;
    -I) [ -f "$file" ] && valid_rule "$@" && { echo "$rule"; cat "$file"; } >"$file.new" && mv "$file.new" "$file" ;;
    -C) [ -f "$file" ] && grep -qxF -- "$rule" "$file" ;;
    -D)
        [ -f "$file" ] && grep -qxF -- "$rule" "$file" || exit 1
        awk -v rule="$rule" '!done && $0 == rule { done = 1; next } { print }' "$file" >"$file.new" && mv "$file.new" "$file"
        ;;
    -S) [ -f "$file" ] && { echo "-N $chain"; cat "$file"; } ;;
    -E)
        new=$1
        [ -f "$file" ] && [ ! -f "$CHAINS/$new" ] || exit 1
        mv "$file" "$CHAINS/$new"
        sed -i "s/^-A $chain /-A $new /" "$CHAINS/$new"
        for other in "$CHAINS"/*; do
            sed -i "s/ -j $chain\$/ -j $new/" "$other"
        done
        ;;
    *) exit 2 ;;
esac
IPTABLES

    cat >"$BATS_TEST_TMPDIR/bin/curl" <<'CURL'
#!/usr/bin/env bash
echo "$*" >>"$REPORTS"
CURL
    chmod +x "$BATS_TEST_TMPDIR/bin/iptables" "$BATS_TEST_TMPDIR/bin/curl"
}

allow() {
    printf 'APP_PORT=3020\nALLOWED_SOURCE=%s\nAGENT_TOKEN=token\n' "$1" >"$APP_DIR/.env"
}

jumps() {
    sed -n 's/.* -j //p' "$CHAINS/DOCKER-USER"
}

@test "limits the port to the allowed sources" {
    allow 192.168.1.10,10.0.0.0/8

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(jumps)" = BARCODESCANNER ]
    grep -qx -- '-A DOCKER-USER -p tcp -m conntrack --ctorigdstport 3020 --ctdir ORIGINAL -j BARCODESCANNER' "$CHAINS/DOCKER-USER"
    [ "$(cat "$CHAINS/BARCODESCANNER")" = "$(printf '%s\n' \
        '-A BARCODESCANNER -i lo -j RETURN' \
        '-A BARCODESCANNER -i docker0 -j RETURN' \
        '-A BARCODESCANNER -i br+ -j RETURN' \
        '-A BARCODESCANNER -s 192.168.1.10 -j RETURN' \
        '-A BARCODESCANNER -s 10.0.0.0/8 -j RETURN' \
        '-A BARCODESCANNER -j DROP')" ]
    [ ! -f "$CHAINS/BARCODESCANNER-NEW" ]
    [ "$(cat "$RUN_DIR/barcodescanner-firewall.state")" = '3020|192.168.1.10,10.0.0.0/8' ]
}

@test "replaces the rules when the allowed sources change" {
    allow 192.168.1.10
    bash "$SCRIPT"
    allow 192.168.1.20

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(jumps)" = BARCODESCANNER ]
    grep -qx -- '-A BARCODESCANNER -s 192.168.1.20 -j RETURN' "$CHAINS/BARCODESCANNER"
    refute grep -q 192.168.1.10 "$CHAINS/BARCODESCANNER"
}

@test "does nothing when the settings and the rules are as they were" {
    allow 192.168.1.10
    bash "$SCRIPT"
    : >"$CALLS"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    refute grep -qv -- '^-[NC] DOCKER-USER' "$CALLS"
}

@test "a bad entry keeps the rules that were in place and is reported once" {
    allow 192.168.1.10
    bash "$SCRIPT"
    allow 192.168.1.10,192.168.1.300

    run bash "$SCRIPT"

    [ "$status" -eq 1 ]
    [ "$(jumps)" = BARCODESCANNER ]
    grep -qx -- '-A BARCODESCANNER -s 192.168.1.10 -j RETURN' "$CHAINS/BARCODESCANNER"
    grep -q '"level":"error"' "$REPORTS"
    grep -q 'X-Agent-Token: token' "$REPORTS"

    run bash "$SCRIPT"

    [ "$status" -eq 1 ]
    [ "$(grep -c '"level":"error"' "$REPORTS")" -eq 1 ]
}

@test "a bad entry with no rules in place closes the port to all but this machine" {
    allow 192.168.1.300

    run bash "$SCRIPT"

    [ "$status" -eq 1 ]
    [ "$(jumps)" = BARCODESCANNER-CLOSED ]
    [ "$(cat "$CHAINS/BARCODESCANNER-CLOSED")" = "$(printf '%s\n' \
        '-A BARCODESCANNER-CLOSED -i lo -j RETURN' \
        '-A BARCODESCANNER-CLOSED -i docker0 -j RETURN' \
        '-A BARCODESCANNER-CLOSED -i br+ -j RETURN' \
        '-A BARCODESCANNER-CLOSED -j DROP')" ]
    [ ! -f "$RUN_DIR/barcodescanner-firewall.state" ]
}

@test "the fixed entry replaces the closed port" {
    allow 192.168.1.300
    run bash "$SCRIPT"
    allow 192.168.1.30

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(jumps)" = BARCODESCANNER ]
    [ ! -f "$CHAINS/BARCODESCANNER-CLOSED" ]
    [ ! -f "$RUN_DIR/barcodescanner-firewall.failed" ]
}

@test "an empty ALLOWED_SOURCE removes the limit" {
    allow 192.168.1.10
    bash "$SCRIPT"
    allow ''

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ -z "$(jumps)" ]
    [ ! -f "$CHAINS/BARCODESCANNER" ]
    [[ "$output" == *'open to the whole network'* ]]
}
