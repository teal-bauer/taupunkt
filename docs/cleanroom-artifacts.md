# Dirty-artifact inventory (provenance record)

Prepared by the analysis side (parent Pi session) on monolith (WSL2), 2026-12-10.
These artifacts are the reverse-engineering inputs. They live outside the repository and must
not be read by the implementation side; this file is the audit record that they exist.

Reproduction commands (analysis side only):

```
sha256sum <file>                                   # per-file hash
(cd <dir> && find . -type f -print0 | LC_ALL=C sort -z | xargs -0 sha256sum) | sha256sum
                                                   # single manifest hash over a tree
```

## Primary artifacts

| Path                                                                    | Bytes   | SHA-256                                                            |
| ----------------------------------------------------------------------- | ------- | ------------------------------------------------------------------ |
| `/home/teal/Downloads/fensto/fensto-1.1.0.xapk`                         | 5352479 | `65275a3740c4851ef3a6fde314e2f636654720f5301d0f6e81224107f5540735` |
| `/home/teal/Downloads/fensto/xapk-extracted/de.infinityakhi.fensto.apk` | 5222730 | `19b8cf77ed28df419b83bff015bbe43eccee61b8571cf5aeab775917a81cb311` |
| `/home/teal/Downloads/fensto/xapk-extracted/config.arm64_v8a.apk`       | 70069   | `1648a90650dc347496b77159bfaa4bede7059359a8761fd338b2372cfe73ab4e` |
| `/home/teal/Downloads/fensto/xapk-extracted/config.mdpi.apk`            | 46062   | `55966377f9bacc0b606d33fd651a3a5a23aaeddb3844126407f8b6063a1ddf89` |
| `/home/teal/Downloads/fensto/xapk-extracted/icon.png`                   | 11902   | `19659cb684c810f10f52c57638c89d6a985af6b41fc01d288269bd1f6fd15d37` |
| `/home/teal/Downloads/fensto/xapk-extracted/manifest.json`              | 1070    | `c1f0b526d0ecc329f16444ff2bb360e74183065c8ce37ea63216e2c3def73129` |
| `/home/teal/Downloads/fensto/SHA256SUMS.txt`                            | 84      | `92b515aa0a61398c2a71be9d0da8cf6509000ef1981005d2e808ffafa5384695` |
| `/home/teal/Downloads/fensto/REPORT.md`                                 | 23102   | `96761a1b25a7cecff2720c18c18ed137e17c3f8b81a0e8e67f528f69d0cb10f0` |

## Directory manifests

| Path                                         | Files | Size | Manifest SHA-256 (see command above)                               |
| -------------------------------------------- | ----- | ---- | ------------------------------------------------------------------ |
| `/home/teal/Downloads/fensto/apk`            | 146   | 7.3M | `7da625b59d15df00e0a64500cc982c15aee09a2f5cd3c444d021b4bd33870d0a` |
| `/home/teal/Downloads/fensto/xapk-extracted` | 5     | 5.2M | `7672c07a93a0b3a9865a5ce7547ba6c70806d500abc67ca563f5fe9f422e5eb7` |
| `/tmp/fensto-jadx`                           | 4367  | 34M  | `0223bfb86558f083fccb2d23821cc5e66114b1528723401684f7157bdb8bc2c4` |
| `/tmp/pw`                                    | 2261  | 305M | `e6b1dbd7bfd2ebfe290a40b02a84c795ac4a8c362e8f63ca28134051e0e5c0ab` |

## Notes

- `~/Downloads/fensto/apk/` is the unzipped base APK (binary resources, dex, assets).
- `/tmp/fensto-jadx/` is jadx 1.5.1 output (Java sources plus decoded resources) and is
  regenerable: `jadx -d /tmp/fensto-jadx --show-bad-code <base apk>`.
- `/tmp/pw/` holds the acquisition scripts and the downloader response (Play-backed mirror
  metadata), not app content.
- `/tmp` is volatile: the jadx tree and the `/tmp/pw` working files may disappear on reboot;
  the APK set and `REPORT.md` under `~/Downloads/fensto/` are the durable record.
