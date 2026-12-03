import { chmodSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { elevenlabsEngine, openaiEngine } from '../../../src/walkthrough/video/cloud'
import {
  installPiperVoice,
  piperEngine,
  systemEngine,
} from '../../../src/walkthrough/video/engines'
import type { Deps, Http, Runner } from '../../../src/walkthrough/video/run'
import { findProgram, runOrThrow } from '../../../src/walkthrough/video/run'
import { pcmToWav, wavInfo } from '../../../src/walkthrough/video/wav'

const WAV = pcmToWav(Buffer.alloc(22050 * 2), 22050)

/** A runner that records each call and writes a WAV file where the program writes its output. */
interface Call {
  cmd: string
  args: string[]
  input?: string
  /** The text of the `-f` file of `say`, read while the call runs. */
  file?: string
}
function fakeRunner(stdout = ''): Runner & { calls: Call[] } {
  const calls: Call[] = []
  const run = (async (cmd, args, o) => {
    const f = cmd.endsWith('say') && args.includes('-f') ? args[args.indexOf('-f') + 1]! : ''
    calls.push({ cmd, args, input: o?.input, file: f ? readFileSync(f, 'utf8') : undefined })
    const out =
      args[args.indexOf(cmd.endsWith('say') ? '-o' : cmd.endsWith('espeak-ng') ? '-w' : '-f') + 1]
    if (out?.endsWith('.wav')) writeFileSync(out, WAV)
    return { code: 0, stdout: Buffer.from(stdout), stderr: '' }
  }) as Runner & { calls: typeof calls }
  run.calls = calls
  return run
}

/** A folder with an executable file for each name, for a PATH. */
function bin(...names: string[]): string {
  const dir = mkdtempSync(join(tmpdir(), 'skillsaw-bin-'))
  for (const name of names) {
    writeFileSync(join(dir, name), '#!/bin/sh\n')
    chmodSync(join(dir, name), 0o755)
  }
  return dir
}

function deps(over: Partial<Deps> = {}): Deps {
  const tmp = mkdtempSync(join(tmpdir(), 'skillsaw-eng-'))
  return {
    run: fakeRunner(),
    http: (async () => {
      throw new Error('no network in this test')
    }) as Http,
    env: { PATH: bin() },
    platform: 'darwin',
    home: tmp,
    tmp,
    ...over,
  }
}

const SAY_VOICES = `Albert              en_US    # Hello! My name is Albert.
Daniel              en_GB    # Hello! My name is Daniel.
Eddy (English (US)) en_US    # Hello! My name is Eddy.
Anna                de_DE    # Hallo! Ich heiße Anna.
Samantha (English (US)) en_US    # Hello! My name is Samantha.
Samantha (English (US)) en_US    # Hello! My name is Samantha.`

describe('findProgram', () => {
  it('finds an executable file on PATH, and nothing for a name that is not there', () => {
    const dir = bin('ffmpeg')
    expect(findProgram('ffmpeg', { PATH: `/nowhere:${dir}` }, 'darwin')).toBe(join(dir, 'ffmpeg'))
    expect(findProgram('piper', { PATH: dir }, 'darwin')).toBeUndefined()
  })
})

describe('runOrThrow', () => {
  it('says when a program did not end in its time limit, and gives the error text of a failure', async () => {
    const slow: Runner = async () => {
      await new Promise(done => setTimeout(done, 30))
      return { code: 255, stdout: Buffer.alloc(0), stderr: '' }
    }
    await expect(
      runOrThrow(deps({ run: slow }), '/usr/bin/ffmpeg', [], { timeout: 10 }),
    ).rejects.toThrow('ffmpeg did not end in 0.01 seconds, so the CLI stopped it')
    const bad: Runner = async () => ({
      code: 1,
      stdout: Buffer.alloc(0),
      stderr: 'Invalid argument\n',
    })
    await expect(runOrThrow(deps({ run: bad }), 'ffmpeg', [])).rejects.toThrow(
      'ffmpeg failed (exit code 1): Invalid argument',
    )
  })
})

describe('the system engine', () => {
  it('lists the voices of the language, the region of the locale first', async () => {
    const d = deps({ env: { PATH: bin('say') }, run: fakeRunner(SAY_VOICES) })
    const voices = await systemEngine(d).voices('en-GB')
    expect(voices.map(v => v.id)).toEqual([
      'Daniel',
      'Samantha (English (US))',
      'Eddy (English (US))',
      'Albert',
    ])
  })

  it('puts the natural voices first and the novelty voices last', async () => {
    const d = deps({ env: { PATH: bin('say') }, run: fakeRunner(SAY_VOICES) })
    expect((await systemEngine(d).voices('en-US')).map(v => v.id)).toEqual([
      'Samantha (English (US))',
      'Eddy (English (US))',
      'Albert',
      'Daniel',
    ])
  })

  it('speaks with `say` from a text file, so a text that starts with "-" is not a flag', async () => {
    const run = fakeRunner()
    const d = deps({ env: { PATH: bin('say') }, run })
    const wav = await systemEngine(d).speak('-5 items. Select Save.', 'Samantha', '')
    expect(wavInfo(wav).seconds).toBe(1)
    const call = run.calls[0]!
    expect(call.args).toEqual(
      expect.arrayContaining([
        '-v',
        'Samantha',
        '--file-format=WAVE',
        '--data-format=LEI16@22050',
        '-f',
      ]),
    )
    expect(call.args).not.toContain('-5 items. Select Save.')
    expect(call.file).toBe('-5 items. Select Save.')
  })

  it('uses espeak-ng on Linux, and says what to install when it is not there', async () => {
    const run = fakeRunner()
    const d = deps({ platform: 'linux', env: { PATH: bin('espeak-ng') }, run })
    expect(await systemEngine(d).problem()).toBe('')
    await systemEngine(d).speak('Hello.', 'en-us', '')
    expect(run.calls[0]!.args).toEqual(expect.arrayContaining(['-v', 'en-us', '-w']))
    expect(await systemEngine(deps({ platform: 'linux' })).problem()).toMatch(
      /espeak-ng is not installed.*apt-get install espeak-ng/s,
    )
  })

  it('is not supported on Windows', async () => {
    expect(await systemEngine(deps({ platform: 'win32' })).problem()).toMatch(
      /not supported on win32.*piper/s,
    )
  })
})

describe('the Piper engine', () => {
  const voiceDir = () => {
    const dir = mkdtempSync(join(tmpdir(), 'skillsaw-voices-'))
    for (const v of ['en_US-lessac-medium', 'de_DE-thorsten-medium']) {
      writeFileSync(join(dir, `${v}.onnx`), 'model')
      writeFileSync(join(dir, `${v}.onnx.json`), '{}')
    }
    return dir
  }

  it('gives the install command when Piper is not there', async () => {
    expect(await piperEngine(deps()).problem()).toMatch(/pipx install piper-tts/)
  })

  it('finds Piper through SKILLSAW_PIPER and the voices in SKILLSAW_PIPER_VOICES', async () => {
    const dir = voiceDir()
    const d = deps({
      env: { PATH: '', SKILLSAW_PIPER: join(bin('piper'), 'piper'), SKILLSAW_PIPER_VOICES: dir },
    })
    expect(await piperEngine(d).problem()).toBe('')
    const voices = await piperEngine(d).voices('en-US')
    expect(voices.filter(v => v.installed).map(v => v.id)).toEqual(['en_US-lessac-medium'])
    // The voices that are not installed show with the command that installs them.
    expect(voices.find(v => !v.installed)?.note).toMatch(/walkthrough voice install en_US-/)
  })

  it('puts en_US-ryan-medium first of the installed voices: the default voice', async () => {
    const dir = voiceDir()
    for (const ext of ['.onnx', '.onnx.json'])
      writeFileSync(join(dir, `en_US-ryan-medium${ext}`), '{}')
    const d = deps({ env: { PATH: bin('piper'), SKILLSAW_PIPER_VOICES: dir } })
    const voices = await piperEngine(d).voices('en-US')
    expect(voices.filter(v => v.installed).map(v => v.id)).toEqual([
      'en_US-ryan-medium',
      'en_US-lessac-medium',
    ])
    // A different language keeps its own first voice.
    expect((await piperEngine(d).voices('de-DE'))[0]!.id).toBe('de_DE-thorsten-medium')
  })

  it('prints the phonemes of a text from the debug output of Piper', async () => {
    const dir = voiceDir()
    const calls: { args: string[]; input?: string }[] = []
    const run: Runner = async (_cmd, args, o) => {
      calls.push({ args, input: o?.input })
      return {
        code: 0,
        stdout: Buffer.alloc(0),
        stderr:
          "DEBUG:piper.voice:text=Welcome to switchyard., phonemes=[['w', 'ˈ', 'ɛ', 'l', 'k', 'ʌ', 'm', ' ', 't', 'ə', ' ', 's', 'w', 'ˈ', 'ɪ', 't', 'ʃ', 'j', 'ɑ', 'ː', 'ɹ', 'd', '.']]\n",
      }
    }
    const d = deps({ run, env: { PATH: bin('piper'), SKILLSAW_PIPER_VOICES: dir } })
    const engine = piperEngine(d)
    expect(await engine.phonemes!('Welcome to switchyard.', 'en_US-lessac-medium')).toBe(
      'wˈɛlkʌm tə swˈɪtʃjɑːɹd.',
    )
    expect(calls[0]!.input).toBe('Welcome to switchyard.')
    expect(calls[0]!.args).toContain('--debug')
    expect(systemEngine(deps()).phonemes).toBeUndefined()
  })

  it('sends the text on stdin and reads the WAV file', async () => {
    const dir = voiceDir()
    const run = fakeRunner()
    const d = deps({ run, env: { PATH: bin('piper'), SKILLSAW_PIPER_VOICES: dir } })
    const wav = await piperEngine(d).speak('Select Save.', 'en_US-lessac-medium', '')
    expect(wavInfo(wav).seconds).toBe(1)
    expect(run.calls[0]!.input).toBe('Select Save.')
    expect(run.calls[0]!.args.slice(0, 2)).toEqual(['-m', join(dir, 'en_US-lessac-medium.onnx')])
    await expect(piperEngine(d).speak('Hi.', 'fr_FR-siwis-medium', '')).rejects.toThrow(
      /voice install fr_FR-siwis-medium/,
    )
  })

  it('downloads a voice from the Piper voices repository, with a timeout', async () => {
    const urls: string[] = []
    const http: Http = async (url, init) => {
      urls.push(url)
      expect(init.signal).toBeDefined()
      return new Response(url.includes('.json') ? '{}' : 'model')
    }
    const dir = join(mkdtempSync(join(tmpdir(), 'skillsaw-dl-')), 'voices')
    const d = deps({ http, env: { PATH: '', SKILLSAW_PIPER_VOICES: dir } })
    expect(await installPiperVoice(d, 'en_GB-alan-medium')).toBe(
      join(dir, 'en_GB-alan-medium.onnx'),
    )
    expect(urls[0]).toBe(
      'https://huggingface.co/rhasspy/piper-voices/resolve/main/en/en_GB/alan/medium/en_GB-alan-medium.onnx.json?download=true',
    )
    expect(readFileSync(join(dir, 'en_GB-alan-medium.onnx'), 'utf8')).toBe('model')
    await expect(installPiperVoice(d, '../evil')).rejects.toThrow(/a Piper voice name such as/)
  })
})

describe('the cloud engines', () => {
  it('needs the key in an environment variable', async () => {
    expect(await openaiEngine(deps()).problem()).toMatch(/OPENAI_API_KEY has no value/)
    expect(await elevenlabsEngine(deps()).problem()).toMatch(/ELEVENLABS_API_KEY has no value/)
  })

  it('OpenAI: posts the text and gets WAV, and the error has no key', async () => {
    let sent: { url: string; init: RequestInit } | undefined
    const http: Http = async (url, init) => {
      sent = { url, init }
      return new Response(new Uint8Array(WAV))
    }
    const d = deps({ http, env: { OPENAI_API_KEY: 'sk-test-123' } })
    const wav = await openaiEngine(d).speak('Select Save.', 'coral', '')
    expect(wavInfo(wav).seconds).toBe(1)
    expect(sent!.url).toBe('https://api.openai.com/v1/audio/speech')
    expect(JSON.parse(String(sent!.init.body))).toEqual({
      model: 'gpt-4o-mini-tts',
      input: 'Select Save.',
      voice: 'coral',
      response_format: 'wav',
    })
    expect((sent!.init.headers as Record<string, string>).Authorization).toBe('Bearer sk-test-123')

    const refused: Http = async () =>
      new Response('{"error":"bad key sk-test-123"}', { status: 401 })
    const err = await openaiEngine({ ...d, http: refused })
      .speak('Hi.', 'coral', '')
      .catch(e => e)
    expect(err.message).toMatch(/api.openai.com answered 401/)
    expect(err.message).not.toContain('sk-test-123')
  })

  it('ElevenLabs: asks for PCM at 24 kHz and wraps it as WAV', async () => {
    let url = ''
    const http: Http = async (u, init) => {
      url = u
      expect((init.headers as Record<string, string>)['xi-api-key']).toBe('el-key')
      return new Response(new Uint8Array(Buffer.alloc(24000 * 2)))
    }
    const d = deps({ http, env: { ELEVENLABS_API_KEY: 'el-key' } })
    const wav = await elevenlabsEngine(d).speak('Hi.', 'voice123', '')
    expect(url).toBe('https://api.elevenlabs.io/v1/text-to-speech/voice123?output_format=pcm_24000')
    expect(wavInfo(wav)).toEqual({ rate: 24000, seconds: 1 })
  })

  it('ElevenLabs: lists the voices of the language', async () => {
    const http: Http = async () =>
      Response.json({
        voices: [
          { voice_id: 'a', name: 'Ana', verified_languages: [{ language: 'es' }] },
          { voice_id: 'b', name: 'Ben', labels: { language: 'en' } },
        ],
      })
    const d = deps({ http, env: { ELEVENLABS_API_KEY: 'el-key' } })
    expect((await elevenlabsEngine(d).voices('en-US')).map(v => v.id)).toEqual(['b'])
  })

  it('stops a call that gets no answer, with a clear error', async () => {
    const http: Http = async () => {
      throw Object.assign(new Error('aborted'), { name: 'TimeoutError' })
    }
    const d = deps({ http, env: { OPENAI_API_KEY: 'k' } })
    await expect(openaiEngine(d).speak('Hi.', 'coral', '')).rejects.toThrow(
      /no answer from api.openai.com in 60 seconds/,
    )
  })
})
