#!/bin/sh
# SIEM 单服务：无 postgres，跳过 DB 备份；若后续恢复多服务可再启用
set -eu
echo "[backup] SIEM single-service: no postgres, skip DB backup"
exit 0
