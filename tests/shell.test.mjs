// SPDX-License-Identifier: Apache-2.0

import assert from 'node:assert/strict'
import { test } from 'node:test'
import { BashError, FileStream, Parser, ReadWriter } from '../bash.ts'

test('a stream preserves EOF when closed immediately after a write', async () => {
  const stream = new ReadWriter()
  const pending = stream.read()
  stream.write('buffered')
  stream.close()
  assert.deepEqual(await pending, ['buffered', null])
  assert.deepEqual(await stream.read(), ['', BashError.eof])
  assert.equal(stream.write('late'), BashError.eof)
})

test('clearing a file stream drops existing unread content', async () => {
  const stream = new FileStream('example', 'old')
  await stream.readChar()
  stream.clear()
  stream.write('new')
  stream.close()
  assert.deepEqual(await stream.read(), ['new', null])
  assert.deepEqual(await stream.read(), ['', BashError.eof])
})

test(
  'a pipeline streams all output and returns the last command status',
  { timeout: 1000 },
  async () => {
    const [script, error] = await Parser.ParseString('produce | receive')
    assert.equal(error, null)

    const output = new ReadWriter()
    const status = await script.run(
      {
        async exec([command], stdin, stdout) {
          if (command === 'produce') {
            stdout.write('first\n')
            await new Promise((resolve) => setImmediate(resolve))
            stdout.write('second\n')
            return 2
          }
          while (true) {
            const [text, readError] = await stdin.read()
            if (readError === BashError.eof) return 3
            assert.equal(readError, null)
            stdout.write(text)
          }
        },
      },
      new ReadWriter(),
      output,
      new ReadWriter(),
    )
    assert.equal(output.readSync()[0], 'first\nsecond\n')
    assert.equal(status, 3)
  },
)

test('a failed input redirect reports failure without running the command', async () => {
  const [script, error] = await Parser.ParseString('receive < absent')
  assert.equal(error, null)
  script.getFile = (name, mode) => {
    assert.equal(name, 'absent')
    assert.equal(mode, 'read')
    return null
  }

  const status = await script.run(
    { exec: () => assert.fail('command ran without its input file') },
    new ReadWriter(),
    new ReadWriter(),
    new ReadWriter(),
  )
  assert.equal(status, 1)
})

test('the parser rejects unfinished quotes, groups, and operators', async () => {
  for (const command of [
    "echo 'unfinished",
    'echo "unfinished',
    'echo "$(echo value',
    '(echo value',
    'echo value |',
    'echo value >',
    'echo value && # comment',
  ]) {
    const [, error] = await Parser.ParseString(command)
    assert.equal(error, BashError.unexpectedEof, command)
  }

  const [, error] = await Parser.ParseString('echo value >\necho another line')
  assert.equal(error, BashError.unexpectedToken)
})

test('complete quotes, comments, substitutions, and a final dollar sign still parse', async () => {
  const [script, error] = await Parser.ParseString(
    `echo "two words" 'quoted' "$(echo nested)" $VALUE $
# comment
`,
  )
  assert.equal(error, null)
  const commands = []
  await script.run(
    {
      env: () => 'expanded',
      async exec(args, _stdin, stdout) {
        commands.push(args)
        stdout.write(args.slice(1).join(' ') + '\n')
        return 0
      },
    },
    new ReadWriter(),
    new ReadWriter(),
    new ReadWriter(),
  )
  assert.deepEqual(commands, [
    ['echo', 'nested'],
    ['echo', 'two words', 'quoted', 'nested', 'expanded', '$'],
  ])
})
