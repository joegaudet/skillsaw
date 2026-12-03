import { cpSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { buildOnePager } from '../../src/one-pager/one-pager'
import {
  buildPage,
  EMPTY_SCRIPT,
  SCRIPT_BLOCK,
  syncVendor,
  type PageKind,
} from '../../src/prd/build'
import { buildPage as buildWalkthrough, newPage } from '../../src/walkthrough/page'
import { makeRepo } from '../prd/helpers'

const SKILLS = join(dirname(fileURLToPath(import.meta.url)), '../../../../skills')

/** The example page of a skill, built in a new repo. */
export function example(kind: PageKind, rel: string): { root: string; path: string } {
  const root = makeRepo()
  const path = join(root, rel)
  mkdirSync(dirname(path), { recursive: true })
  const text = readFileSync(join(SKILLS, kind, 'reference/example.html'), 'utf8')
  writeFileSync(path, text)
  syncVendor(path)
  writeFileSync(path, buildPage(text.replace(SCRIPT_BLOCK, EMPTY_SCRIPT), root, kind))
  return { root, path }
}

/** The example one-pager, built in a new repo. Returns the path of the page. */
export function onePager(): string {
  const root = makeRepo()
  const dir = join(root, 'docs/one-pagers/2026-03-01-hold-queue')
  cpSync(join(SKILLS, 'feature-one-pager/reference/example'), dir, { recursive: true })
  buildOnePager(root, dir)
  return join(dir, 'index.html')
}

/** A walkthrough with one step. Returns the path of the page. */
export function walkthrough(): string {
  const root = makeRepo()
  const dir = newPage(root, {
    slug: 'hold',
    title: 'Hold a book',
    owner: 'Sam',
    date: '2026-01-01',
    audience: 'qa',
  })
  const steps = [{ id: 'open', title: 'Open', actions: [{ goto: '/' }], expected: 'The list.' }]
  writeFileSync(join(dir, 'steps.json'), JSON.stringify({ audience: 'qa', steps }))
  return buildWalkthrough(root, dir)
}
