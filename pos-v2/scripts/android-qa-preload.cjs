const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('Pos2Native', {
  postMessage: (message) => ipcRenderer.send('pos2-qa-native', message),
});
