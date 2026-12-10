# Embeddings & Collections

The **Embeddings** and **Collections** sections configure tuvl's vector search stack. Together they power Retrieval-Augmented Generation (RAG) inside your workflows.

| Section | Screenshot |
|---------|-----------|
| Embeddings | ![Embeddings page](../assets/screenshots/insight-embeddings.png) |
| Collections | ![Collections page](../assets/screenshots/insight-collections.png) |

---

## Concepts

**Embedding model** — An `EmbeddingConfig` document defines which model converts text into a vector (e.g. `nomic-embed-text` via Ollama, or OpenAI's `text-embedding-3-small`).

**Collection** — A `CollectionConfig` document names a searchable knowledge base and the embedding model it uses. Every collection lives in one pgvector table, `tuvl_system_vector_store`, on the primary datasource (or the one `spec.vector_datasource` in `config.yaml` names), with a row per document chunk tagged by collection.

To keep several in one file, use `EmbeddingRegistry` (`spec.embeddings: [...]`) and `CollectionRegistry` (`spec.collections: [...]`), each entry with a `name`.

---

## Requirements

Both features require:

1. **pgvector extension** — installed in your PostgreSQL database:
   ```sql
   CREATE EXTENSION IF NOT EXISTS vector;
   ```
2. A connected and enabled **Datasource** (see [Datasources](datasources.md)).

---

## Embeddings

### EmbeddingConfig YAML

```yaml title="models/nomic-embed.yaml"
kind: EmbeddingConfig
version: v1
metadata:
  name: nomic-embed
spec:
  provider: ollama
  model: ollama/nomic-embed-text
  api_base: http://localhost:11434
  dimensions: 768
```

| Field | Description |
|-------|-------------|
| `model` | `provider/model` of an OpenAI-compatible embeddings endpoint (OpenAI, Gemini, Ollama, Cohere, Voyage, a gateway) |
| `provider` | Optional label shown in Insight |
| `api_base` | Optional — a gateway or proxy; Ollama defaults to `OLLAMA_BASE_URL` |
| `api_key` | Optional `${ENV_VAR}` reference; blank uses the provider's key variable |
| `dimensions` | Vector size (default 1536); asked of providers that can shorten their output |

The vector table has one size for every collection: `TUVL_DEFAULT_EMBEDDING_DIMENSIONS` (default 1536),
set before the table is first created. Use embedding models whose vectors have that size: for the example
above, `TUVL_DEFAULT_EMBEDDING_DIMENSIONS=768`.

### Common embedding models

| Provider | Model string | Dimensions |
|----------|-------------|------------|
| Ollama | `ollama/nomic-embed-text` | 768 |
| Ollama | `ollama/mxbai-embed-large` | 1024 |
| OpenAI | `openai/text-embedding-3-small` | 1536 |
| OpenAI | `openai/text-embedding-3-large` | 3072 |
| Cohere | `cohere/embed-english-v3.0` | 1024 |
| Voyage | `voyage/voyage-3` | 1024 |

---

## Collections

### CollectionConfig YAML

```yaml title="models/hr-knowledge-base.yaml"
kind: CollectionConfig
version: v1
metadata:
  name: hr_knowledge_base
spec:
  description: HR policy documents and FAQs
  embedding: nomic-embed      # an embedding's name; default: TUVL_DEFAULT_EMBEDDING
```

### How search ranks

`tuvl.data_search` is hybrid: it fuses the pgvector L2 distance on the embeddings with Postgres
full-text rank (Reciprocal Rank Fusion) and returns the best `top_k` passages with their `score`.
There is no metric to choose.

---

## Using RAG in a workflow

Search and ingest are built-in `code` agents with typed contracts:

```yaml
- id: retrieve_policy
  description: Find the relevant policy passages
  engine: code
  inputs:  { employee_question: str }
  outputs: { hits: "list[json]" }          # [{content, metadata, score}]
  code:
    run: tuvl.data_search
    with: { collection: hr_knowledge_base, query: "{{ employee_question }}", top_k: 5 }
  routes: { default: answer, error: END.failed }

- id: ingest_policy
  description: Add a policy document to the knowledge base
  engine: code
  inputs:  { title: str, content: str }
  outputs: { doc_id: uuid }
  code:
    run: tuvl.data_ingest
    with: { collection: hr_knowledge_base, document: "{{ content }}", metadata: { title: "{{ title }}" } }
  routes: { default: END, error: END.failed }
```

In the workflow editor, a search or ingest step has a **Collection** dropdown listing the collections configured here, with the embedding each
one uses, and the **+ Add step** palette has **Retrieve and answer**: a search routed into an `llm` step that answers only from the passages and
returns its `sources`.

A `loop` agent can also search a collection as a tool, with no wrapper agent:

```yaml
loop:
  model: default
  steering: Answer from the knowledge base only.
  tools:
    - collection: hr_knowledge_base      # offered to the model as search_hr_knowledge_base(query)
      top_k: 3
```

Pass `hits` to an `llm` agent as an input to ground its answer. See the knowledge-base-qa
[example](../examples/example-projects.md).
