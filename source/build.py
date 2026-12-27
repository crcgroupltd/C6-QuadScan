"""Builds C6-QuadScan.html and docs/ from the files in this folder. Run: python3 build.py"""
import subprocess, web

VER = '1.0 beta 24'
read = lambda n: open(n, encoding='utf-8').read()

LICENSE = '''<!--
C6-QuadScan, a diagnostic scan tool for the CFMOTO CFORCE C6, C6 Pro and C6 Pro Touring.
Copyright (C) 2026 CRC Group Ltd.
SPDX-License-Identifier: GPL-3.0-or-later

This program is free software: you can redistribute it and/or modify it under the terms of the
GNU General Public License as published by the Free Software Foundation, either version 3 of the
License, or (at your option) any later version.

This program is distributed in the hope that it will be useful, but WITHOUT ANY WARRANTY; without
even the implied warranty of MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE. See the GNU
General Public License for more details: https://www.gnu.org/licenses/
-->'''

page = f'''<!DOCTYPE html>
<html lang="en" data-theme="dark">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>C6-QuadScan</title>
{LICENSE}
<style>
{read('app.css')}</style>
</head>
<body>
{read('shell.html')}<script>
{read('app.js')}</script>
</body>
</html>
'''.replace('@VER@', VER)

subprocess.run(['node', '--check', 'app.js'], check=True)
open('C6-QuadScan.html', 'w', encoding='utf-8').write(page)
web.build(page)
print('Built', VER, len(page), 'characters')
