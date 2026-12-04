---
'@skillsaw/cli': minor
---

The `walkthrough` skill now proposes a feature script before it runs, in screenshot mode and in video mode. It reads the work: the commits of the branch, the pull request, the PRD or the one-pager. Then it proposes the features that a user can see, each with its steps. In video mode, the script also has the spoken texts. The skill stops until the user approves the script. Then each feature gets its own walkthrough: a folder, a `steps.json`, a screenshot set and, in video mode, a video. The `prd` skill now gives one `a.walkthrough` link for each walkthrough of the PRD.
