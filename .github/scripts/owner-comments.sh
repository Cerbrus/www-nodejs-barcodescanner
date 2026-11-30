#!/usr/bin/env bash
set -euo pipefail

ISSUE=${1:?}
PULL=${2:-}
REPO=${GITHUB_REPOSITORY:?}
OWNER=${GITHUB_REPOSITORY_OWNER:?}
AGENT=${AGENT_LOGIN:-claude[bot]}
COMMENTS=${COMMENTS:-.git/owner-comments.md}

list() {
    gh api --paginate "repos/$REPO/$1?per_page=100" | jq -s 'add // []'
}

trusted() {
    jq -r --arg owner "$OWNER" --arg agent "$AGENT" \
        '.[] | select(.user.login == $owner or .user.login == $agent) | "### \(.user.login), \(.created_at)\n\n\(.body // "")\n"'
}

issue_part() {
    local issue
    issue=$(gh api "repos/$REPO/issues/$ISSUE")
    echo "# Issue #$ISSUE: $(jq -r .title <<<"$issue")"
    echo
    jq -r --arg owner "$OWNER" \
        'if .user.login == $owner then .body // "" else "Written by \(.user.login), not by the owner: its text is left out here." end' <<<"$issue"
    echo
    echo "## Comments by the owner and the agent"
    echo
    list "issues/$ISSUE/comments" | trusted
}

pull_part() {
    local pull
    pull=$(gh api "repos/$REPO/pulls/$PULL")
    echo "# Pull request #$PULL: $(jq -r .title <<<"$pull")"
    echo
    echo "Branch: \`$(jq -r .head.ref <<<"$pull")\`"
    echo
    jq -r --arg owner "$OWNER" --arg agent "$AGENT" \
        'if .user.login == $owner or .user.login == $agent then .body // "" else "Opened by \(.user.login): its text is left out here." end' <<<"$pull"
    echo
    echo "## Comments by the owner and the agent"
    echo
    list "issues/$PULL/comments" | trusted
}

open_pull_part() {
    local open
    open=$(gh pr list --repo "$REPO" --state open --json number,headRefName \
        --jq "map(select(.headRefName | startswith(\"issue/$ISSUE-\"))) | first // empty | \"#\(.number) on branch \`\(.headRefName)\`\"")
    echo "# Open pull request for this issue"
    echo
    echo "${open:-None.}"
    echo
}

main() {
    {
        issue_part
        open_pull_part
        if [ -n "$PULL" ]; then
            pull_part
        fi
    } >"$COMMENTS"
    echo "Wrote the issue and the comments of $OWNER and $AGENT to $COMMENTS."
}

main "$@"
