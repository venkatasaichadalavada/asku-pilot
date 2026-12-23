import { execFileSync } from 'node:child_process';
const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
if (process.platform === 'darwin') { run('swiftc', ['-O', '-swift-version', '5', 'native/mac/TestBench.swift', '-o', 'native/mac/bin/test-bench']); run('node', ['native/mac/test.mjs']); }
else run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'native/win/test.ps1']);
