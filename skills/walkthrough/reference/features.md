# The feature script

One feature is one task that a user does from start to end. Each feature gets its own folder,
`steps.json`, screenshot set and, in video mode, video.

## Find the features

1. Read the work: the commits of the branch (`git log <default branch>..HEAD`), the changed
   files (`git diff --stat <default branch>...HEAD`), the pull request, and the `FR-n` of the
   PRD or the release steps of the one-pager.
2. Keep each change that a user can see: a new page, control, message or result.
3. Put the changes of one user task into one feature.
4. Put the features in the order that a user meets them, or in the order of the PRD.
5. Propose 2 to 6 features. Propose one feature only when the work has one task. With more than
   6, propose the 6 that change the most for a user, and list the others.

Each steps file must run alone. A feature must not need the data that a different feature
makes: use the seed data, or make the data in its first steps.

## Write the script

Write one block for each feature, with these parts. Then list each change that no feature
shows, with its reason (for example "no UI" or "tests only").

| Part | Screenshot mode | Video mode |
| --- | --- | --- |
| Name and slug | Yes | Yes |
| Source: the commits, files or `FR-n` | Yes | Yes |
| Start and end: the first screen and the result | Yes | Yes |
| Each step: the title and what the screenshot shows | Yes | Yes |
| The `intro`, the spoken text of each step and the `outro` | No | Yes, at the `video.detail` level (`video.md`) |

```text
Feature script: branch notes-search, 9 commits. 2 features, each with screenshots and a video.

1. Make a note (notes-create). Source: FR-1. Start: the empty list. End: the note in the list.
   Intro: "This video shows how to make a note."
   1. Write a note: the New note field with text. Voice: "Type your note. Then select Save note."
   2. See the note: the message Note saved. Voice: "The message Note saved shows."
   Outro: "Your note is in the list."
2. Search the notes (notes-search). ...
Not shown: the search index of the database (no UI).
```

## Approval

Show the script, then stop until the user approves it. Do not run `new` or `capture` before the
approval.

- With a question tool, ask "Do you approve this feature script?" with the options **Approve**
  (recommended), **Change it** (the user says what) and **Remove features** (the user names them).
- With no question tool, end the message with "Answer 'approve', or say what to change."
- After a change, show the full script again and stop again.

Skip the stop only when the request gives the features and their steps.
