$PYTHON = Get-Content graphify-out\.graphify_python
& $PYTHON scratch\run_detect.py | Out-File -FilePath graphify-out\.graphify_detect.json -Encoding utf8 -NoNewline
