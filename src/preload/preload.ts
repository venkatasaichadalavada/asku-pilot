import { contextBridge, ipcRenderer } from 'electron';

/** The only door between the app's windows and its main process. Every message name is listed here. */
const calls = ['home:info', 'settings:set', 'key:set', 'key:check', 'models:list', 'local:state', 'local:get', 'local:add', 'local:stop', 'local:remove', 'permissions', 'speed:check', 'log:clear', 'usage:clear', 'route:save', 'route:delete', 'route:start', 'route:again', 'link', 'icon', 'auto:add', 'auto:set', 'auto:delete', 'auto:start', 'watch:stop', 'sounds:try', 'home:try'] as const;
const sends = ['bar:ready', 'bar:submit', 'bar:open', 'bar:close', 'bar:hide', 'bar:fold', 'bar:mic', 'bar:route', 'bar:stop', 'bar:again', 'bar:resume', 'bar:approve', 'bar:soon', 'bar:answer', 'bar:more', 'bar:over', 'bar:typing', 'bar:drag', 'bar:settings', 'overlay:ready', 'overlay:over', 'overlay:clear', 'home:done', 'home:close', 'camera:ready', 'camera:blind', 'camera:playing', 'camera:seen', 'bar:glass', 'home:glass', 'board:ready', 'board:step', 'board:close', 'board:save'] as const;
const hears = ['bar:state', 'bar:level', 'bar:type', 'look', 'overlay:cursor', 'overlay:marks', 'home:page', 'home:changed', 'local:progress', 'camera:do', 'camera:look', 'sounds:heard', 'board:show', 'board:do'] as const;

contextBridge.exposeInMainWorld('pilot', {
  call: (name: string, ...args: unknown[]) => { if (!(calls as readonly string[]).includes(name)) throw new Error(`Unknown call ${name}`); return ipcRenderer.invoke(name, ...args); },
  send: (name: string, ...args: unknown[]) => { if ((sends as readonly string[]).includes(name)) ipcRenderer.send(name, ...args); },
  on: (name: string, hear: (...args: unknown[]) => void) => { if ((hears as readonly string[]).includes(name)) ipcRenderer.on(name, (_e, ...args) => hear(...args)); },
});
