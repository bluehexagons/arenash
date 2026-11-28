// SPDX-License-Identifier: Apache-2.0

const path = require('node:path')
const { app, BrowserWindow } = require('electron')

function openWindow() {
  const window = new BrowserWindow({
    width: 800,
    height: 600,
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  })

  window.loadFile(path.join(__dirname, 'dist', 'index.html')).catch((error) => {
    console.error(error)
    app.exit(1)
  })
}

app.whenReady().then(() => {
  openWindow()
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) openWindow()
  })
})

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit()
})
