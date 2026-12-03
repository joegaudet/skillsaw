# The skillsaw brand files

- `skillsaw.svg` is the gem: the square logo of skillsaw.
- `favicon.svg` is the same gem at a lower level of detail, for small sizes.

Do not edit these files by hand. The build script of the Workbench gems writes them:
`ember-workbench/_src/gems/build.mjs` in the repository `joegaudet/joegaudet.github.io`.

To change the gem:

1. Change the `skillsaw` spec in `build.mjs`.
2. Run `node build.mjs` in that folder.
3. Copy `ember-workbench/images/logos/skillsaw.svg` to `skillsaw.svg` in this folder.
4. Copy `ember-workbench/_src/gems/favicons/skillsaw.svg` to `favicon.svg` in this folder.
