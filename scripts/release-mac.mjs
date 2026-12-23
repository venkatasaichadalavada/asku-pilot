// Builds the Mac download, signed with a Developer ID and checked by Apple. For whoever publishes a release:
//   1. a "Developer ID Application" certificate in the Keychain
//   2. xcrun notarytool store-credentials AskuPilot --apple-id … --team-id …
//   3. node scripts/release-mac.mjs "Rentuku Technologies LLC (2K2WQB6WLM)"
import { execFileSync } from 'node:child_process';
const [identity, profile = 'AskuPilot', out = 'release'] = process.argv.slice(2), run = (cmd, args, env = {}) => execFileSync(cmd, args, { stdio: 'inherit', env: { ...process.env, ...env } });
if (!identity) { console.error('Whose certificate? node scripts/release-mac.mjs "Name (TEAMID)"'); process.exit(1); }
run('npm', ['run', 'build']);
run('npx', ['electron-builder', '--mac', 'dmg', '--arm64', '--publish', 'never', '-c.artifactName=Asku-Pilot-Mac.${ext}', `-c.directories.output=${out}`, `-c.mac.identity=${identity}`, '-c.mac.hardenedRuntime=true', '-c.mac.entitlements=assets/entitlements.mac.plist', '-c.mac.entitlementsInherit=assets/entitlements.mac.plist', '-c.mac.notarize=true', '-c.electronFuses.resetAdHocDarwinSignature=false', '-c.dmg.sign=true'], { APPLE_KEYCHAIN_PROFILE: profile });
const dmg = `${out}/Asku-Pilot-Mac.dmg`;
run('xcrun', ['notarytool', 'submit', dmg, '--keychain-profile', profile, '--wait']); run('xcrun', ['stapler', 'staple', dmg]);
run('spctl', ['--assess', '--type', 'open', '--context', 'context:primary-signature', '-v', dmg]);
