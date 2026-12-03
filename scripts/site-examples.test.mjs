// Tests for the copy of the example artifacts into site/examples.
import assert from 'node:assert/strict'
import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { describe, it } from 'node:test'

import { copyExamples } from './site-examples.mjs'

const put = (root, path, text) => {
  mkdirSync(dirname(join(root, path)), { recursive: true })
  writeFileSync(join(root, path), text)
}

const index = (...ids) => JSON.stringify(ids.map(id => ({ id, href: `${id}/index.html` })))

// A source folder with the layout of a real run, and small files.
function fixture() {
  const src = mkdtempSync(join(tmpdir(), 'skillsaw-examples-src-'))
  const prd =
    '<a href="../../one-pagers/2026-12-02-x/index.html">plan</a>' +
    '<script src="../_assets/mermaid.min.js"></script>'
  put(src, 'prd/2026-12-02-x/index.html', prd)
  put(src, 'prd/2026-12-02-x/screens/used.png', 'png')
  put(src, 'prd/_assets/mermaid.min.js', 'js')
  put(src, 'prd/screens/run-1280.png', 'a picture of the run, not a part of the page')
  put(src, 'prd/index-of-kind.html', index('2026-12-02-x'))
  put(src, 'prd/interview.json', '{"skill":"prd","note":"/Users/somebody/dev/app/cli.js"}')
  put(src, 'one-pager/2026-12-02-x/index.html', '<p>plan</p>')
  put(src, 'one-pager/2026-12-02-x/ui/a.html', '<p>mock-up</p>')
  put(src, 'one-pager/index-of-kind.html', index('2026-12-02-x'))
  put(src, 'one-pager/interview.json', '{"skill":"feature-one-pager"}')
  symlinkSync('one-pager', join(src, 'one-pagers'))
  // A walkthrough source has its page in the kind folder, with other files of the run.
  put(src, 'walkthrough/index.html', '<img src="shots/01.png">')
  put(src, 'walkthrough/steps.json', '[]')
  put(src, 'walkthrough/shots/01.png', 'png')
  put(src, 'walkthrough/inline.html', 'a large copy')
  put(src, 'walkthrough/index-of-kind.html', index('2026-12-02-w'))
  // A report is there two times: with a short name, and with the name that the CLI gave.
  put(src, 'code-quality/round-1/index.html', '<p>report 2</p>')
  put(src, 'code-quality/2026-12-02-b/index.html', '<p>report 1</p>')
  put(src, 'code-quality/2026-12-02-b-02/index.html', '<p>report 2</p>')
  put(src, 'code-quality/index-of-kind.html', index('2026-12-02-b-02', '2026-12-02-b'))
  put(src, 'pr/round-1.md', '### Polish round 1 of 2')
  // The narrated run has a newer copy of the walkthrough page, with its video.
  put(src, 'walkthrough-video/walkthrough/index.html', '<video src="video/walkthrough.mp4">')
  put(src, 'walkthrough-video/walkthrough/steps.json', '{"video":{}}')
  put(src, 'walkthrough-video/walkthrough/shots/01.png', 'png 2')
  for (const name of ['walkthrough.mp4', 'poster.png', 'captions.vtt', 'timeline.json'])
    put(src, `walkthrough-video/walkthrough/video/${name}`, name)
  put(src, 'walkthrough-video/walkthrough/video/cache/a.wav', 'audio cache')
  put(src, 'walkthrough-video/walkthrough/video/work/frame.png', 'work file')
  put(src, 'walkthrough-video/fetch.mp4', 'a copy of the run')
  // A design review that is open: the answers are not for the site.
  put(src, 'design-review/2026-12-02-r/index.html', '<iframe src="stages/a.html">')
  put(src, 'design-review/2026-12-02-r/stages/a.html', '<p>mock-up</p>')
  put(src, 'design-review/2026-12-02-r/review.json', '{}')
  put(src, 'design-review/2026-12-02-r/responses.json', '{}')
  put(src, 'design-review/2026-12-02-r/responses/ana.json', '{}')
  put(src, 'design-review/index-of-kind.html', index('2026-12-02-r'))
  put(src, 'design-review/interview.json', '{"skill":"design-review"}')
  return src
}

describe('copyExamples', () => {
  it('copies each page to the folder that it has in a host repo, with no change', () => {
    const dest = join(mkdtempSync(join(tmpdir(), 'skillsaw-examples-out-')), 'examples')
    copyExamples(fixture(), dest)
    const read = path => readFileSync(join(dest, path), 'utf8')
    const has = path => existsSync(join(dest, path))

    assert.match(read('skillsaw/prd/2026-12-02-x/index.html'), /href="\.\.\/\.\.\/one-pagers\//)
    assert.ok(has('skillsaw/prd/2026-12-02-x/screens/used.png'))
    assert.ok(has('skillsaw/prd/_assets/mermaid.min.js'))
    assert.ok(!has('skillsaw/prd/screens'), 'the pictures of the run are not a part of the site')
    assert.equal(read('skillsaw/prd/index.html'), index('2026-12-02-x'))
    assert.ok(has('skillsaw/one-pagers/2026-12-02-x/ui/a.html'))
    assert.ok(has('skillsaw/one-pagers/index.html'))
    assert.ok(has('skillsaw/walkthroughs/2026-12-02-w/index.html'))
    assert.ok(has('skillsaw/walkthroughs/2026-12-02-w/steps.json'))
    assert.ok(has('skillsaw/walkthroughs/2026-12-02-w/shots/01.png'))
    assert.ok(!has('skillsaw/walkthroughs/2026-12-02-w/inline.html'))
    assert.equal(read('skillsaw/quality/2026-12-02-b/index.html'), '<p>report 1</p>')
    assert.equal(read('skillsaw/quality/2026-12-02-b-02/index.html'), '<p>report 2</p>')
    assert.ok(!has('skillsaw/quality/round-1'), 'one copy of each report')
    assert.equal(read('pr/round-1.md'), '### Polish round 1 of 2')
    assert.equal(read('interviews/feature-one-pager.json'), '{"skill":"feature-one-pager"}')
    assert.match(read('interviews/prd.json'), /"~\/dev\/app\/cli\.js"/, 'no home folder name')
  })

  it('writes the config and the tree.json of the knowledge base, so a copy keeps them', () => {
    const dest = join(mkdtempSync(join(tmpdir(), 'skillsaw-examples-out-')), 'examples')
    copyExamples(fixture(), dest)
    const config = JSON.parse(readFileSync(join(dest, '.skillsaw/config.json'), 'utf8'))
    assert.equal(config.docs.prd, 'skillsaw/prd')
    assert.equal(config.docs.tree, 'skillsaw')
    assert.equal(config.livery.accent, '#4f46e5', 'the livery of the example pages')
    const tree = JSON.parse(readFileSync(join(dest, 'skillsaw/tree.json'), 'utf8'))
    assert.ok(tree.groups.length > 0)
    assert.equal(tree.published, undefined, 'a claude.ai link is private: the site has none')
  })

  it('copies the narrated walkthrough with its video, and not the work files of the video', () => {
    const dest = join(mkdtempSync(join(tmpdir(), 'skillsaw-examples-out-')), 'examples')
    copyExamples(fixture(), dest)
    const page = 'skillsaw/walkthroughs/2026-12-02-w'
    const has = path => existsSync(join(dest, page, path))
    assert.match(readFileSync(join(dest, page, 'index.html'), 'utf8'), /<video/)
    assert.equal(readFileSync(join(dest, page, 'shots/01.png'), 'utf8'), 'png 2')
    for (const name of ['walkthrough.mp4', 'poster.png', 'captions.vtt', 'timeline.json'])
      assert.ok(has(`video/${name}`), name)
    assert.ok(!has('video/cache'), 'the audio cache is not for the site')
    assert.ok(!has('video/work'))
    assert.ok(!has('fetch.mp4'))
  })

  it('copies a design review page and its stages, and never the answers or the source', () => {
    const dest = join(mkdtempSync(join(tmpdir(), 'skillsaw-examples-out-')), 'examples')
    copyExamples(fixture(), dest)
    const has = path => existsSync(join(dest, 'skillsaw/design-reviews', path))
    assert.ok(has('index.html'))
    assert.ok(has('2026-12-02-r/index.html'))
    assert.ok(has('2026-12-02-r/stages/a.html'))
    assert.ok(!has('2026-12-02-r/review.json'))
    assert.ok(!has('2026-12-02-r/responses.json'), 'the answers of reviewers are not public')
    assert.ok(!has('2026-12-02-r/responses'))
    assert.ok(existsSync(join(dest, 'interviews/design-review.json')))
  })

  it('removes the private claude.ai link of a live review from each copied page', () => {
    const src = fixture()
    const live = 'https://claude.ai/artifact/Abc_12-x'
    put(src, 'design-review/2026-12-02-r/index.html', `<td>Published on claude.ai: ${live}.</td>`)
    put(src, 'design-review/index-of-kind.html', `${index('2026-12-02-r')} "change":"${live}"`)
    put(src, 'design-review/interview.json', `{"note":"${live}"}`)
    const dest = join(mkdtempSync(join(tmpdir(), 'skillsaw-examples-out-')), 'examples')
    copyExamples(src, dest)
    for (const path of [
      'skillsaw/design-reviews/2026-12-02-r/index.html',
      'skillsaw/design-reviews/index.html',
      'interviews/design-review.json',
    ]) {
      const text = readFileSync(join(dest, path), 'utf8')
      assert.ok(!text.includes('claude.ai/artifact'), `${path} has the private link`)
    }
    const page = readFileSync(join(dest, 'skillsaw/design-reviews/2026-12-02-r/index.html'), 'utf8')
    assert.match(page, /Published on claude\.ai\. The link is private to the reviewers\./)
  })

  it('gives the same files when it runs two times, and removes a stale file', () => {
    const src = fixture()
    const dest = join(mkdtempSync(join(tmpdir(), 'skillsaw-examples-out-')), 'examples')
    copyExamples(src, dest)
    const first = readFileSync(join(dest, 'skillsaw/prd/2026-12-02-x/index.html'), 'utf8')
    put(dest, 'skillsaw/prd/stale.html', 'old')
    copyExamples(src, dest)
    assert.equal(readFileSync(join(dest, 'skillsaw/prd/2026-12-02-x/index.html'), 'utf8'), first)
    assert.ok(!existsSync(join(dest, 'skillsaw/prd/stale.html')))
  })

  it('refuses a target folder that is not named examples', () => {
    assert.throws(() => copyExamples(fixture(), mkdtempSync(join(tmpdir(), 'x-'))), /examples/)
  })
})
