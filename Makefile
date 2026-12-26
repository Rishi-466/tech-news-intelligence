# Local week-1 commands. Needs: Docker running, Python 3.11 (via uv), Node.

setup:
	uv venv --python 3.11 .venv
	uv pip install --python .venv/bin/python -r requirements.txt
	cd web && npm install && npm run build

db:
	docker compose up -d --wait db

# Write path: polls the feeds until interrupted. First run downloads about 8 GB of models.
pipeline: db
	.venv/bin/python -m tni.pipeline

# Read path: page and JSON on http://127.0.0.1:8000
serve: db
	.venv/bin/uvicorn tni.api:app --host 127.0.0.1 --port 8000

stats: db
	.venv/bin/python -m tni.pipeline stats $(SINCE)

test:
	.venv/bin/python -m unittest discover -s tests -v

.PHONY: setup db pipeline serve stats test
