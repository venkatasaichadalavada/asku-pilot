// Builds the native helper for this system. On a Mac it runs on both Apple silicon and Intel.
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, rmSync, statSync } from 'node:fs';

const run = (cmd, args) => execFileSync(cmd, args, { stdio: 'inherit' });
if (process.platform === 'darwin') {
  mkdirSync('native/mac/bin', { recursive: true });
  run('clang++', ['-fobjc-arc', '-std=c++17', '-O2', '-fvisibility=hidden', '-bundle', '-undefined', 'dynamic_lookup', '-mmacosx-version-min=14.0', '-arch', 'arm64', '-arch', 'x86_64', '-framework', 'AppKit', '-framework', 'QuartzCore', 'native/mac/Glass.mm', '-o', 'native/mac/bin/glass.node']);
  const src = ['native/mac/main.swift', 'native/mac/Video.swift', 'native/mac/Notes.swift', 'native/mac/Sounds.swift', 'native/mac/Playing.swift', 'native/mac/Second.swift'], out = 'native/mac/bin/asku-helper';
  if (!process.argv.includes('--force') && existsSync(out) && src.every((f) => statSync(out).mtimeMs > statSync(f).mtimeMs)) process.exit(0);
  mkdirSync('native/mac/bin', { recursive: true });
  const parts = ['arm64', 'x86_64'].map((arch) => { const o = `${out}-${arch}`; run('swiftc', ['-O', '-swift-version', '5', '-target', `${arch}-apple-macos14.0`, ...src, '-o', o]); return o; });
  run('lipo', ['-create', ...parts, '-output', out]);
  parts.forEach((p) => rmSync(p));
  run('codesign', ['--force', '--sign', '-', out]);
} else if (process.platform === 'win32') run('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'native/win/build.ps1']);
else { console.error('Asku Pilot runs on macOS and Windows.'); process.exit(1); }
