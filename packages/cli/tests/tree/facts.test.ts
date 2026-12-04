import { describe, expect, it } from 'vitest'
import { parse } from '../../src/core/html'
import { factsOf } from '../../src/tree/facts'

describe('tree facts: what each document holds', () => {
  it('counts the changes, the release steps and the risks of a one-pager', () => {
    const doc = parse(`
      <section id="change"><div class="card">a</div><div class="card">b</div></section>
      <section id="release"><h2>Release</h2><h3>1</h3><h3>2</h3><h3>3</h3></section>
      <section id="risks"><table><thead><tr><th>R</th></tr></thead><tbody><tr><td>x</td></tr></tbody></table></section>`)
    expect(factsOf('one-pager', doc)).toBe('2 changes · 3 release steps · 1 risk')
  })

  it('counts the requirements and the work items of a PRD', () => {
    const doc = parse(
      '<div id="FR-1"></div><div id="FR-2"></div><div id="NFR-1"></div><div id="WI-1"></div><div id="FW-1"></div><a href="#FR-1">FR-1</a>',
    )
    expect(factsOf('prd', doc)).toBe('2 FRs · 1 NFR · 1 work item · 1 future-work item')
  })

  it('gives the options and the chosen option of an ADR', () => {
    const doc = parse(`<section id="options">
      <article class="option" id="OPT-1"><h3><span class="option-id">OPT-1</span>Queue table</h3></article>
      <article class="option" id="OPT-2"><h3><span class="option-id">OPT-2</span>Redis</h3></article></section>
      <section id="decision"><p class="chosen" data-option="OPT-2">Chosen: OPT-2.</p></section>`)
    expect(factsOf('adr', doc)).toBe('2 options · chose Redis')
  })

  it('counts the steps of a walkthrough, and names its parts', () => {
    const doc = parse(`<section id="steps">
      <button data-tab="test">QA</button><button data-tab="help">Help</button>
      <article class="wt-step" data-step="a"></article><article class="wt-step" data-step="b"></article>
      <article class="wt-step" data-step="a"></article><article class="wt-step" data-step="b"></article></section>`)
    expect(factsOf('walkthrough', doc)).toBe('2 steps · QA script and help guide')
  })

  it('gives nothing for a page with no facts', () => {
    expect(factsOf('prd', parse('<p>x</p>'))).toBe('')
    expect(factsOf('triage', parse('<p>x</p>'))).toBe('')
  })
})
