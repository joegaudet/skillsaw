// The patterns of text that is not ASD-STE100. `rules/simplified-technical-english.md` gives the same
// patterns for an author, with examples. Each pattern must have few false hits: a hit fails a check.

/** The id of a prose rule. */
export type RuleId =
  | 'STE-CONTRAST'
  | 'STE-DASH'
  | 'STE-WORD'
  | 'STE-FILLER'
  | 'STE-PHRASAL'
  | 'STE-QUESTION'
  | 'STE-LENGTH'

/** One pattern of a rule, and what to write in its place. */
export interface Pattern {
  id: RuleId
  re: RegExp
  fix: string
}

const CONTRAST_FIX = 'say what it is or what to do; write a "Do not" sentence only to stop an error'

// "X, not Y", "not X but Y", "It's not X, it's Y", "not just X": a negated alternative next to the claim.
const CONTRAST: RegExp[] = [
  /,\s+not\s+[\w"'`“‘(]/i,
  /\(not\s/i,
  /\bnot\s+(?:just|only|merely|simply|solely)\b/i,
  /\b(?:is|are|was|were|does|do|did)(?:n't|n’t|\s+not)\s+(?:about|just|only|merely|simply)\b/i,
  /\b(?:it|this|that)(?:'s|’s|\s+is|\s+was)\s+not\b[^.;!?]*?(?:[,;:—–]|\s-\s)\s*(?:it|this|that|they)(?:'s|’s|\s+is|\s+are|\s+was)\b/i,
  /\bnot\s+[^.;:!?,]{1,50}?\s+but\s+(?:rather|also|because|to|a|an|the|in|on|for|by|with)\b/i,
  /\bnot because\b/i,
  /\brather than\b/i,
  /\bmore than (?:just|merely|simply)\b/i,
  /\bless about\b[^.!?]*\bmore about\b/i,
  /(?:^|[.!?]\s+)Not\s+[^.!?]{1,40}[.!?]\s+(?:Not|Just|Only)\b/,
]

// Each word: the STE word to use. The words are not in the STE dictionary, and agents use them often.
const WORDS: [RegExp, string][] = [
  [/\bleverag(?:e|es|ed|ing)\b/i, 'use'],
  [/\butili[sz](?:e|es|ed|ing|ation)\b/i, 'use'],
  [/\bfacilitat(?:e|es|ed|ing)\b/i, 'help, or let'],
  [/\bensur(?:e|es|ed|ing)\b/i, 'make sure'],
  [/\brobust(?:ly|ness)?\b/i, 'say what it resists'],
  [/\bseamless(?:ly)?\b/i, 'delete it, or say what works'],
  [/\bcomprehensive(?:ly)?\b/i, 'full, or all'],
  [/\bcrucial(?:ly)?\b/i, 'important, or necessary'],
  [/\bvital(?:ly)?\b/i, 'necessary'],
  [/\bpivotal\b/i, 'important'],
  [/\bparamount\b/i, 'most important'],
  [/\bdelv(?:e|es|ed|ing)\b/i, 'examine'],
  [/\bstreamlin(?:e|es|ed|ing)\b/i, 'make simpler'],
  [/\bempower(?:s|ed|ing)?\b/i, 'let'],
  [/\belevat(?:e|es|ed|ing)\b/i, 'improve'],
  [/\bholistic(?:ally)?\b/i, 'full'],
  [/\bsynerg(?:y|ies|istic)\b/i, 'delete it'],
  [/\b(?:cutting-edge|state-of-the-art|game-?changer|best-in-class|world-class)\b/i, 'delete it'],
  [/\bmyriad\b/i, 'many'],
  [/\bplethora\b/i, 'many'],
  [/\bfoster(?:s|ed|ing)?\b/i, 'help'],
  [/\bbolster(?:s|ed|ing)?\b/i, 'make stronger'],
  [/\bshowcas(?:e|es|ed|ing)\b/i, 'show'],
  [/\bcommenc(?:e|es|ed|ing)\b/i, 'start'],
  [/\binitiat(?:e|es|ed|ing)\b/i, 'start'],
  [/\bin order to\b/i, 'to'],
  [/\bprior to\b/i, 'before'],
  [/\bsubsequent(?:ly)?\b/i, 'then, or after'],
  [/\badditionally\b/i, 'also'],
  [/\bfurthermore\b/i, 'also'],
  [/\bmoreover\b/i, 'also'],
  [/\b(?:thus|hence)\b/i, 'so'],
  [/\bwhilst\b/i, 'while'],
  [/\bnumerous\b/i, 'many'],
]

// Words that say nothing. Delete them.
const FILLER: RegExp[] = [
  /\b(?:it(?:'s|’s|\s+is)\s+)?worth (?:noting|mentioning)\b/i,
  /\bit(?:'s|’s|\s+is)\s+important to (?:note|remember)\b/i,
  /(?:^|[.!?]\s+)(?:Importantly|Notably|Crucially|Ultimately|Essentially|Fundamentally|Interestingly),/,
  /\bat its (?:core|heart)\b/i,
  /\bin essence\b/i,
  /\bsimply put\b/i,
  /(?:^|[.!?]\s+)That said,/,
  /\bhere(?:'s|’s|\s+is) the (?:thing|catch|kicker)\b/i,
  /\blet(?:'s|’s)\b/i,
  /\b(?:deep[\s-]dive|dive into|dives into)\b/i,
  /\bthe key (?:insight|takeaway|point) is\b/i,
  /\bkey takeaways?\b/i,
  /\bin today(?:'s|’s)\b/i,
  /\bwhether you(?:'re|’re|\s+are)\b/i,
  /\b(?:not to mention|needless to say|obviously)\b/i,
  /(?:^|[.!?]\s+)In (?:summary|conclusion),/,
]

// Phrasal verbs, and the STE verb for each.
const PHRASAL: [RegExp, string][] = [
  [/\bset(?:s|ting)?\s+up\b/i, 'configure, or make'],
  [/\bfind(?:s|ing)?\s+out\b|\bfound\s+out\b/i, 'find'],
  [/\bcarr(?:y|ies|ied|ying)\s+out\b/i, 'do'],
  [/\bfigur(?:e|es|ed|ing)\s+out\b/i, 'find'],
  [/\bpoint(?:s|ed|ing)?\s+out\b/i, 'show, or say'],
  [/\bend(?:s|ed|ing)?\s+up\b/i, 'become'],
  [/\bc(?:o|a)me(?:s)?\s+up\s+with\b/i, 'make, or find'],
  [/\blook(?:s|ed|ing)?\s+into\b/i, 'examine'],
  [/\bget(?:s|ting)?\s+rid\s+of\b|\bgot\s+rid\s+of\b/i, 'remove'],
  [/\broll(?:s|ed|ing)?\s+out\b/i, 'release'],
]

// "The result? X." and "Why? Because X.": a short question that the next sentence answers.
const QUESTION = /(?:^|[.!:]\s+)(?:(?:The|So|And)\s+[\w-]+|Why|How|What|Result|Answer)\?\s+[A-Z]/

export const PATTERNS: Pattern[] = [
  ...CONTRAST.map(re => ({ id: 'STE-CONTRAST' as const, re, fix: CONTRAST_FIX })),
  {
    id: 'STE-DASH',
    re: /[^\s—]\s*—\s*[^\s—]|\s–\s/,
    fix: 'write two sentences, or use a colon or a comma',
  },
  ...WORDS.map(([re, use]) => ({ id: 'STE-WORD' as const, re, fix: `use "${use}"` })),
  ...FILLER.map(re => ({ id: 'STE-FILLER' as const, re, fix: 'delete it' })),
  ...PHRASAL.map(([re, use]) => ({ id: 'STE-PHRASAL' as const, re, fix: `use "${use}"` })),
  { id: 'STE-QUESTION', re: QUESTION, fix: 'write the statement' },
]

/** A descriptive sentence has 25 words or fewer. */
export const MAX_WORDS = 25
