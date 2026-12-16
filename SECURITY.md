# Security Policy

## Supported versions

Only the latest version of LAZER Tools on the `main` branch (and live at [vorhand.co.uk](https://www.vorhand.co.uk)) is supported with security fixes.

## Reporting a vulnerability

Please do not open a public issue for a security vulnerability.

Report it privately via GitHub's private vulnerability reporting for this repository if available (Security tab → Report a vulnerability), or through the Submit feedback / bug / idea route on the live site, clearly marked as a security report.

Please include:

- What the issue is and where it occurs
- Steps to reproduce
- Device/browser and version shown on the site
- Any proof of concept, without including other people's private data

## Design notes

LAZER Tools is a static, client-side project: no backend, no accounts, no file uploads and no tracking. User files and data are processed locally in the browser and stored only in `localStorage` on the user's device. Reports that a tool sends data somewhere unexpected are treated as high priority.
