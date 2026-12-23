#!/usr/bin/env bash
# Сборка компилятора для сайта: tools/runner.sh. Нужен .NET SDK 10, папка с ним в DOTNET_DIR (по умолчанию .work/net/sdk).
# Кладёт результат в web/public/runner. Рядом с исходниками остаются только bin и obj, их git не видит.
set -e
cd "$(dirname "$0")/.."
W="$PWD/.work/net"; D="${DOTNET_DIR:-$W/sdk}"
p() { command -v cygpath >/dev/null && cygpath -w "$1" || echo "$1"; }
export DOTNET_ROOT="$(p "$D")" NUGET_PACKAGES="$(p "$W/nuget")" DOTNET_CLI_HOME="$(p "$W/home")" DOTNET_CLI_TELEMETRY_OPTOUT=1 DOTNET_NOLOGO=1
"$D/dotnet" publish runner/Runner.csproj -c Release -o "$W/out" 2>&1 | grep -E "error|warning CS|Runner ->" | sort -u | cut -c1-240
test "${PIPESTATUS[0]}" = 0
cp -r "$W/out/wwwroot/_framework/." web/public/runner/_framework/
