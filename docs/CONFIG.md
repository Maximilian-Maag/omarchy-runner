# Configuration

The runner reads an optional JSON config from:

    ~/.config/omarchy-runner/config.json      (honours $XDG_CONFIG_HOME)

Every field is optional. A missing, wrongly-typed or unknown value falls back to
the default, so a broken config can never break the launcher. See
`config/config.example.json` for a starting point:

    cp config/config.example.json ~/.config/omarchy-runner/config.json

## Keys

| Key | Type | Default | Meaning |
|-----|------|---------|---------|
| `max` | positive int | `40` | Most results shown for a query. |
| `perRunnerCap` | positive int | `8` | Most results a single runner may contribute. |
| `position` | `"center"` \| `"top"` | `"center"` | Where the surface sits. |
| `disabled` | list of runner ids | `[]` | Runners to leave out entirely. |
| `weights` | map of runner id → positive number | `{applications:1.4, calculator:1.4, web:1.2, files:0.8}` | Ranking weight per runner; only the listed runners can be tuned, others keep `1.0`. |

## Runner ids

`applications`, `command`, `calculator`, `web`, `windows`, `sessions`, `places`, `files`,
`bookmarks`, `plugins`, `help`, `datetime`, `unicode`, `env`, `spell`, `media`,
`workspaces`, `tmux`, `contacts`, `history`, `recent`, `calendar`, `settings`,
`systemd`, `packages`, `kill`, `man`, `devices`, `dictionary`.

## Example

```json
{
  "max": 25,
  "perRunnerCap": 5,
  "position": "top",
  "disabled": ["history", "man"],
  "weights": { "applications": 2.0, "files": 1.0 }
}
```
