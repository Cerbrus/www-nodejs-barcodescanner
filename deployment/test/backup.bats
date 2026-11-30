#!/usr/bin/env bats

refute() {
    if "$@"; then
        return 1
    fi
}

setup() {
    SCRIPT="$BATS_TEST_DIRNAME/../backup.sh"
    export APP_DIR="$BATS_TEST_TMPDIR/app" STUB="$BATS_TEST_TMPDIR/stub" LOG="$BATS_TEST_TMPDIR/log"
    REMOTE="$BATS_TEST_TMPDIR/remote.git"
    mkdir -p "$APP_DIR/data" "$STUB/bin"
    export PATH="$STUB/bin:$PATH"
    export GIT_CONFIG_COUNT=1 GIT_CONFIG_KEY_0=core.autocrlf GIT_CONFIG_VALUE_0=false

    cat >"$STUB/bin/sqlite3" <<'SQLITE'
#!/usr/bin/env bash
echo "sqlite3 $*" >>"$LOG"
cat "$STUB/dump"
SQLITE
    cat >"$STUB/bin/curl" <<'CURL'
#!/usr/bin/env bash
echo "curl $*" >>"$LOG"
CURL
    chmod +x "$STUB/bin/sqlite3" "$STUB/bin/curl"

    git init --quiet --bare "$REMOTE"
    printf 'APP_PORT=3020\nAGENT_TOKEN=token\nBACKUP_REPO=%s\n' "$REMOTE" >"$APP_DIR/.env"
    echo database >"$APP_DIR/data/app.db"
    printf 'BEGIN TRANSACTION;\nCREATE TABLE item(id);\nCOMMIT;\n' >"$STUB/dump"
}

remote_file() {
    git --git-dir="$REMOTE" show "HEAD:$1"
}

@test "does nothing while BACKUP_REPO is empty" {
    printf 'BACKUP_REPO=\n' >"$APP_DIR/.env"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [[ "$output" == *'BACKUP_REPO is not set'* ]]
    [ ! -d "$APP_DIR/backup" ]
}

@test "does nothing before there is a database" {
    rm "$APP_DIR/data/app.db"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [[ "$output" == *'no database'* ]]
    [ ! -d "$APP_DIR/backup" ]
}

@test "dumps the database, copies the recipe pictures, commits and pushes" {
    mkdir -p "$APP_DIR/data/recipe-pictures"
    echo picture >"$APP_DIR/data/recipe-pictures/1.jpg"
    echo other >"$APP_DIR/data/recipe-pictures/notes.txt"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(remote_file app.sql)" = "$(cat "$STUB/dump")" ]
    [ "$(remote_file recipe-pictures/1.jpg)" = picture ]
    refute remote_file recipe-pictures/notes.txt
    grep -q '"level":"info","message":"backup: pushed' "$LOG"
}

@test "an untouched database is not dumped again" {
    bash "$SCRIPT"
    : >"$LOG"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [[ "$output" == *'database untouched since the last backup'* ]]
    refute grep -q sqlite3 "$LOG"
}

@test "a changed database with the same dump makes no commit" {
    bash "$SCRIPT"
    commits=$(git --git-dir="$REMOTE" rev-list --count HEAD)
    sleep 1
    touch "$APP_DIR/data/app.db"

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [[ "$output" == *'no changes since the last backup'* ]]
    [ "$(git --git-dir="$REMOTE" rev-list --count HEAD)" -eq "$commits" ]
}

@test "an incomplete dump keeps the previous backup and is reported" {
    bash "$SCRIPT"
    sleep 1
    touch "$APP_DIR/data/app.db"
    printf 'BEGIN TRANSACTION;\nCREATE TABLE item(id);\n' >"$STUB/dump"

    run bash "$SCRIPT"

    [ "$status" -eq 1 ]
    [ "$(cat "$APP_DIR/backup/app.sql")" = "$(printf 'BEGIN TRANSACTION;\nCREATE TABLE item(id);\nCOMMIT;')" ]
    [ ! -f "$APP_DIR/backup/app.sql.new" ]
    grep -q '"level":"error","message":"backup: the dump was incomplete' "$LOG"
}

@test "a commit that did not reach the remote is pushed on the next run" {
    bash "$SCRIPT"
    git -C "$APP_DIR/backup" -c user.name=test -c user.email=test@example.invalid commit --quiet --allow-empty -m unpushed

    run bash "$SCRIPT"

    [ "$status" -eq 0 ]
    [ "$(git --git-dir="$REMOTE" log -1 --format=%s)" = unpushed ]
}
