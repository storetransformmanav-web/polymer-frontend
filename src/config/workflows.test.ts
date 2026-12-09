/// <reference types="node" />
// (Reads the workflow files from disk, so it needs Node's types.)
import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

/**
 * Guards the GitHub Actions workflows: they run with the repository's token, so each must ask for
 * the least it needs, and none may run code from a pull request with write access or paste
 * attacker-controlled text into a shell command.
 */

const DIR = join(process.cwd(), '.github', 'workflows')
const workflows = readdirSync(DIR)
  .filter((name) => /\.ya?ml$/.test(name))
  .map((name) => ({ name, text: readFileSync(join(DIR, name), 'utf8') }))

describe('GitHub Actions workflows', () => {
  it('has at least one workflow to check', () => {
    expect(workflows.length).toBeGreaterThan(0)
  })

  it('declares read-only permissions for the token', () => {
    const offenders = workflows
      .filter(
        ({ text }) =>
          !/^permissions:\s*\n\s+contents:\s*read\s*$/m.test(text) ||
          /^\s+[a-z-]+:\s*write\s*$/m.test(text),
      )
      .map(({ name }) => name)

    expect(offenders).toEqual([])
  })

  it('never runs on pull_request_target or workflow_run (they carry write access)', () => {
    const offenders = workflows
      .filter(({ text }) => /pull_request_target|workflow_run/.test(text))
      .map(({ name }) => name)

    expect(offenders).toEqual([])
  })

  it('never pastes event text (titles, branch names, messages) into a shell command', () => {
    const offenders = workflows
      .filter(({ text }) =>
        /run:[^\n]*\$\{\{\s*github\.(event\.(issue|pull_request|comment|review|head_commit|commits)|head_ref)/.test(
          text,
        ),
      )
      .map(({ name }) => name)

    expect(offenders).toEqual([])
  })

  it('does not leave the checkout token on disk', () => {
    const offenders = workflows
      .filter(({ text }) => text.includes('actions/checkout'))
      .filter(({ text }) => !/persist-credentials:\s*false/.test(text))
      .map(({ name }) => name)

    expect(offenders).toEqual([])
  })

  it('has no secret or token written into a workflow', () => {
    const offenders = workflows
      .filter(({ text }) =>
        /(ghp_|github_pat_|AKIA[0-9A-Z]{16}|-----BEGIN [A-Z ]*PRIVATE KEY-----)/.test(
          text,
        ),
      )
      .map(({ name }) => name)

    expect(offenders).toEqual([])
  })
})
