// SPDX-License-Identifier: Apache-2.0

import { readFile } from 'node:fs/promises'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: {
    modulePreload: { polyfill: false },
    license: { fileName: 'THIRD-PARTY-LICENSES.md' },
    rolldownOptions: {
      output: {
        postBanner: '/* See NOTICE and THIRD-PARTY-LICENSES.md for license information. */',
      },
    },
  },
  plugins: [
    {
      name: 'arenash-license-notices',
      apply: 'build',
      async generateBundle() {
        for (const fileName of ['LICENSE', 'NOTICE', 'LICENSES/CC-BY-NC-4.0.txt']) {
          const source = await readFile(new URL(fileName, import.meta.url))
          this.emitFile({ type: 'asset', fileName, source })
        }
      },
    },
  ],
})
