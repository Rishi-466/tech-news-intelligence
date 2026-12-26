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

# Free edition, as the GitHub workflow builds it: the page plus headline files in web/dist.
# Look at it with: cd web && npx vite preview
static:
	cd web && npm run build -- --base=./
	.venv/bin/python -m tni.static

test:
	.venv/bin/python -m unittest discover -s tests -v

.PHONY: setup db pipeline serve stats static test
