# Security policy

## Supported versions

Security fixes are applied to the latest released version of Manushelf.

## Reporting a vulnerability

Please report a suspected vulnerability privately to the repository owner rather than opening a public issue. Include the Manushelf version, Obsidian version, platform, reproduction steps, and the minimum vault structure needed to reproduce it. Do not include private note contents.

You should receive an acknowledgement within seven days. A confirmed issue will be assessed, fixed, and disclosed after a patched release is available.

## Data boundary

Manushelf only reads and writes the active Obsidian vault through public Obsidian APIs. It has no telemetry, analytics, accounts, runtime network requests, remote code loading, or self-update mechanism. Vault Markdown is treated as text and is not executed.
