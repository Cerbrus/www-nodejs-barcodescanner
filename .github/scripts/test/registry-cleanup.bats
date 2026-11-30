#!/usr/bin/env bats

NOW=1000000000
DAY=86400

setup() {
    export GITHUB_REPOSITORY_OWNER=owner
    source "$BATS_TEST_DIRNAME/../registry-cleanup.sh"
    KEEP_VERSIONS=10
    KEEP_TAGS=''
    MIN_AGE_HOURS=24
    CHILDREN="$BATS_TEST_TMPDIR/children"
    : >"$CHILDREN"
    children_of() {
        sed -n "s/^$3 //p" "$CHILDREN"
    }
    mkdir -p "$BATS_TEST_TMPDIR/bin"
    printf '#!/usr/bin/env bash\necho "unexpected $(basename "$0") $*" >&2\nexit 1\n' >"$BATS_TEST_TMPDIR/bin/curl"
    cp "$BATS_TEST_TMPDIR/bin/curl" "$BATS_TEST_TMPDIR/bin/gh"
    chmod +x "$BATS_TEST_TMPDIR/bin/curl" "$BATS_TEST_TMPDIR/bin/gh"
    export PATH="$BATS_TEST_TMPDIR/bin:$PATH"
}

version() {
    local id=$1 age_days=$2 tags=${3:-}
    echo "$id sha256:$id $((NOW - age_days * DAY)) $tags"
}

removed() {
    versions_to_remove owner/barcodescanner-app token "$NOW" | cut -d' ' -f1 | tr '\n' ' ' | sed 's/ $//'
}

@test "keeps latest and the ten newest versions, and removes older versions" {
    list=$(
        for patch in $(seq 1 13); do
            tags=1.2.$patch
            if [ "$patch" -eq 13 ]; then
                tags=$tags,latest
            fi
            version "v$patch" $((20 - patch)) "$tags"
        done
    )

    [ "$(removed <<<"$list")" = 'v1 v2 v3' ]
}

@test "compares versions as numbers, so 1.2.10 is newer than 1.2.9" {
    KEEP_VERSIONS=2
    list=$(
        version a 5 1.2.9
        version b 5 1.2.10
        version c 5 1.2.11,latest
    )

    [ "$(removed <<<"$list")" = a ]
}

@test "keeps every version younger than a day" {
    KEEP_VERSIONS=1
    list=$(
        version old 3 1.0.1
        version young 0 1.0.2
        version untagged 0
        version newest 2 1.0.3,latest
    )

    [ "$(removed <<<"$list")" = old ]
}

@test "keeps the tags named in KEEP_TAGS" {
    KEEP_VERSIONS=1
    KEEP_TAGS='pinned, other'
    list=$(
        version a 5 1.0.1,pinned
        version b 5 1.0.2
        version c 5 1.0.3,latest
    )

    [ "$(removed <<<"$list")" = b ]
}

@test "keeps the children of a kept index and removes untagged leftovers" {
    KEEP_VERSIONS=1
    echo "sha256:index sha256:child1 sha256:child2" >"$CHILDREN"
    echo "sha256:child2 sha256:grandchild" >>"$CHILDREN"
    list=$(
        version index 5 1.0.2,latest
        version child1 5
        version child2 5
        version grandchild 5
        version orphan 5
        version oldindex 5 1.0.1
    )

    [ "$(removed <<<"$list")" = 'orphan oldindex' ]
}

@test "commit tags of the release train go with their age" {
    list=$(
        version latest 5 1.0.1,latest,0123456789abcdef0123456789abcdef01234567
        version train 5 fedcba9876543210fedcba9876543210fedcba98
    )

    [ "$(removed <<<"$list")" = train ]
}

@test "removes nothing when no version is tagged latest" {
    list=$(
        version a 5 1.0.1
        version b 5
    )

    run versions_to_remove owner/barcodescanner-app token "$NOW" <<<"$list"

    [ "$status" -eq 1 ]
    [ -z "$output" ]
}

@test "stops when the children of a kept index cannot be read" {
    children_of() {
        return 22
    }
    list=$(
        version index 5 1.0.1,latest
        version child 5
    )

    run versions_to_remove owner/barcodescanner-app token "$NOW" <<<"$list"

    [ "$status" -eq 2 ]
    [ -z "$output" ]
}

@test "removes nothing from a package whose manifests cannot be read" {
    DRY_RUN=false
    pull_token() {
        echo token
    }
    versions_of() {
        version index 5 1.0.2,latest
        version child 5
        version oldindex 5 1.0.1
    }
    children_of() {
        return 22
    }

    run clean_package barcodescanner-app

    [ "$status" -eq 1 ]
    [ "$output" = 'barcodescanner-app: a manifest could not be read, nothing is removed' ]
}
