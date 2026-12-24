# Code signing policy

This page says who may sign Asku Pilot and how a signed file is made.

## Where things stand

* **macOS:** every release is signed with the Developer ID of Rentuku Technologies LLC and checked by Apple (notarized).
* **Windows:** the installers and `asku-helper.exe` are not signed yet. Windows shows a warning, and Smart App Control blocks
  them. We are applying for free code signing for open source projects. This page will name the provider and the
  certificate when that is in place. Follow [issue 1](https://github.com/venkatasaichadalavada/asku-pilot/issues/1).

## Until the Windows files are signed

* A blue "Windows protected your PC" message: press **More info**, then **Run anyway**.
* "Smart App Control blocked this app": Smart App Control only runs apps that are signed or that Microsoft already knows.
  It can be turned off under Settings, Privacy & security, Windows Security, App & browser control, Smart App Control
  settings. On most versions of Windows 11 it cannot be turned on again without resetting Windows, so decide with that
  in mind.
* Check the file first: `Get-FileHash .\\Asku-Pilot-Windows.exe -Algorithm SHA256` must give the line for that file in
  `SHA256SUMS.txt` beside the release.

## How a release is made

* Release files are built by GitHub Actions from this repository, from the tag of the release, with the workflow in
  `.github/workflows/release.yml`. Nothing is built by hand and uploaded, except the macOS file, which is built from the
  same tag on the maintainer's Mac because Apple's check needs the Developer ID.
* Only files built this way are signed. We sign our own program only: the app, its installer and its helper.
* Every release is approved by the owner before it is signed and published.
* `SHA256SUMS.txt` beside each release lists the checksum of every file.

## Who does what

| Role | Who |
|---|---|
| Authors and committers | [@venkatasaichadalavada](https://github.com/venkatasaichadalavada) |
| Reviewers | [@venkatasaichadalavada](https://github.com/venkatasaichadalavada). Every change from someone else is reviewed before it is merged |
| Approvers of a release | [@venkatasaichadalavada](https://github.com/venkatasaichadalavada) |

The account uses two-step sign-in on GitHub. Nobody else can push to `main` or publish a release.

## Privacy

This program will not transfer any information to other networked systems unless specifically requested by the user or
the person installing or operating it. With a model on the computer, tasks stay on the computer. With an API key the user
adds, what is needed for a task goes to that provider, under that provider's terms. The details are in
[PRIVACY.md](../PRIVACY.md).

## What is under which license

The code is under the MIT license. The Asku character, the sounds and the Rentuku name and logo are trademarks and artwork
of Rentuku Technologies LLC and are not part of that license; see [BRAND.md](../BRAND.md).
