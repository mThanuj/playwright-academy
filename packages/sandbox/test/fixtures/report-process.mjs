// Test-only preload for permissions.test.ts. It runs before the harness and, when the harness
// exits, reports which dangerous capabilities are still on the host `process` object.
const NAMES = [
  'getBuiltinModule',
  'binding',
  '_linkedBinding',
  'dlopen',
  'kill',
  '_kill',
  '_debugProcess',
  '_debugEnd',
  'execve',
  'abort',
  'chdir',
  'setuid',
  'setgid',
  'seteuid',
  'setegid',
  'setgroups',
  'initgroups',
  'loadEnvFile',
  'report',
];
const present = () => NAMES.filter((name) => process[name] !== undefined);
const before = present();
process.on('exit', () => {
  process._rawDebug(`ACADEMY-PROCESS-REPORT ${JSON.stringify({ before, left: present() })}`);
});
