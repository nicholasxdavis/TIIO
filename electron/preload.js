const { contextBridge, ipcRenderer } = require('electron');

// Expose protected methods that allow the renderer process to use
// the ipcRenderer without exposing the entire object
contextBridge.exposeInMainWorld('electron', {
  // Dialog APIs
  selectFolder: () => ipcRenderer.invoke('dialog:selectFolder'),
  
  // File System APIs
  readDir: (dirPath) => ipcRenderer.invoke('fs:readDir', dirPath),
  scanFolder: (folderPath, extensions) => ipcRenderer.invoke('fs:scanFolder', folderPath, extensions),
  getFileInfo: (filePath) => ipcRenderer.invoke('fs:getFileInfo', filePath),
  readFile: (filePath, options) => ipcRenderer.invoke('fs:readFile', filePath, options),
  writeFile: (filePath, data, options) => ipcRenderer.invoke('fs:writeFile', filePath, data, options),
  exists: (filePath) => ipcRenderer.invoke('fs:exists', filePath),
  ensureDir: (dirPath) => ipcRenderer.invoke('fs:ensureDir', dirPath),
  
  // App APIs
  getPath: (name) => ipcRenderer.invoke('app:getPath', name),
  getResourcePath: (relativePath) => ipcRenderer.invoke('app:getResourcePath', relativePath),
  getAddOnPath: () => ipcRenderer.invoke('app:getAddOnPath'),
  openExternal: (url) => ipcRenderer.invoke('shell:openExternal', url),
  
  // Window controls
  minimizeWindow: () => ipcRenderer.send('window:minimize'),
  maximizeWindow: () => ipcRenderer.send('window:maximize'),
  closeWindow: () => ipcRenderer.send('window:close'),
  
  // Platform info
  platform: process.platform,
  isElectron: true
});

