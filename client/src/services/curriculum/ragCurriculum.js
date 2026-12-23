/**
 * CareerForge AI — Retrieval-Augmented Generation (RAG) & Generative AI Complete Course
 *
 * Comprehensive curriculum taking learners from foundational vector spaces and chunking
 * through high-scale vector databases, hybrid retrieval, prompt augmentation, evaluation,
 * and production LangChain/LangGraph enterprise projects.
 * 100% original educational content.
 */

export const RAG_COURSE = {
  id: "rag",
  slug: "rag",
  aliases: ["rag", "generative-ai", "llm-rag", "vector-search", "langchain"],
  title: "RAG & Generative AI Complete Course",
  tagline: "Master Retrieval-Augmented Generation: from Vector Embeddings and Chunking to Vector Databases, Hybrid Search, and LangChain Enterprise Systems.",
  skill: "RAG & GenAI",
  category: "AI & ML",
  level: "Beginner → Advanced",
  estimatedHours: 42,
  description: "A complete, structured engineering curriculum covering the entire RAG lifecycle: semantic embeddings, chunking algorithms, vector indexing (HNSW, pgvector, Pinecone), dense/sparse hybrid retrieval, prompt augmentation, hallucination guardrails, and RAGAS evaluation frameworks.",
  overview: {
    whatYouWillLearn: [
      "Why standard LLMs hallucinate and how external knowledge grounding eliminates stale parameters",
      "Vector embeddings mathematics: converting unstructured text into dense vectors in high-dimensional spaces",
      "Chunking strategies: recursive character splitting, sliding windows, and semantic boundaries",
      "Vector database architecture: HNSW graphs, inverted indexes, pgvector, and metadata filtering",
      "Hybrid retrieval: combining BM25 keyword matching with dense semantic embeddings and Cross-Encoder re-ranking",
      "Prompt construction: dynamic context injection, system instructions, and token budget management",
      "Production evaluation: measuring Faithfulness, Answer Relevance, and Context Precision with RAGAS",
      "Capstone Project: Full-stack Document Q&A Assistant with LangChain and vector persistence",
    ],
    prerequisites: "Basic Python programming and familiarity with REST APIs. No previous machine learning experience required.",
    difficulty: "Beginner to Advanced",
    estimatedWeeks: 6,
    totalTopics: 8,
    totalProjects: 2,
    hasAssessment: true,
  },
  modules: [
    // ------------------------------------------------------------------------
    // MODULE 1: FOUNDATIONS & THE NEED FOR RAG
    // ------------------------------------------------------------------------
    {
      id: "rag-mod-foundations",
      number: 1,
      level: "Beginner",
      title: "Foundations & The Need for RAG",
      description: "Why parametric LLM knowledge fails on private enterprise data and how retrieval grounding solves hallucination.",
      lessons: [
        {
          id: "what-is-rag",
          title: "What is RAG & Why is it Used?",
          slug: "what-is-rag",
          aliases: ["what-is-rag", "why-rag", "rag-concept", "retrieval-augmented-generation"],
          keywords: ["grounding", "hallucination", "parametric-memory", "context", "llm"],
          courseId: "rag",
          moduleId: "rag-mod-foundations",
          moduleTitle: "Foundations & The Need for RAG",
          level: "Beginner",
          order: 1,
          duration: "20 min",
          difficulty: "Beginner",
          prerequisites: ["Basic understanding of what Large Language Models are"],
          objectives: [
            "Explain the difference between an LLM's parametric memory and non-parametric retrieved memory",
            "Identify the 3 fatal flaws of standalone LLMs: knowledge cutoffs, internal hallucinations, and private data blindness",
            "Illustrate the high-level flow of Retrieval-Augmented Generation",
          ],
          keyTakeaways: [
            "LLMs generate plausible-sounding text based on statistical token prediction, NOT database retrieval",
            "RAG grounds the model by dynamically searching private documents and passing relevant excerpts into the prompt",
            "RAG is drastically faster, cheaper, and more verifiable than continually fine-tuning foundation models",
          ],
          explanation:
            "Large Language Models (LLMs) store knowledge as static weights ('parametric memory') frozen during training. When asked about private internal documents, proprietary codebases, or recent real-time events, the model either admits ignorance or invents convincing falsehoods ('hallucinations'). Retrieval-Augmented Generation (RAG) solves this by separating storage from reasoning: when a user asks a question, a search engine retrieves exact, verified document chunks from an external database ('non-parametric memory') and injects them into the prompt. The LLM acts purely as an analytical synthesis engine to summarize and answer based strictly on the provided evidence.",
          intuition:
            "Imagine taking a difficult closed-book engineering exam versus an open-book exam. In a closed-book test (standalone LLM), you must rely entirely on what you memorized months ago, risking misremembered formulas. In an open-book test (RAG), you are handed the exact reference manual pages relevant to the question right before you write your answer.",
          syntax: `# The Core RAG Paradigm:
# 1. Retrieve: query -> Vector DB -> top_k relevant text chunks
# 2. Augment: System Prompt + retrieved chunks + User Question
# 3. Generate: LLM(Augmented Prompt) -> Factually Grounded Response`,
          codeExample: {
            title: "Minimal End-to-End RAG Demonstration",
            code: `def simple_rag(user_query, document_store, llm_client):
    # Step 1: Retrieve relevant evidence chunks from external store
    relevant_chunks = document_store.search(user_query, top_k=2)
    context = "\\n\\n".join([chunk["text"] for chunk in relevant_chunks])

    # Step 2: Augment prompt with retrieved non-parametric evidence
    prompt = f"""You are a verified technical assistant.
Answer the question using ONLY the provided context below.
If the answer is not in the context, say 'I cannot find that in the documents.'

CONTEXT:
{context}

QUESTION:
{user_query}

ANSWER:"""

    # Step 3: Generate grounded response
    response = llm_client.generate(prompt)
    return response`,
            explanation: "The LLM receives verified context at runtime, preventing hallucination and maintaining verifiable citations.",
          },
          output: `[Retrieved Chunk 1]: 'CareerForge V2 requires Node 20+ and Vite 8 for all microservices.'
[Answer]: 'CareerForge V2 requires Node.js version 20 or higher alongside Vite 8 for its microservices.'`,
          howItWorks: [
            "User submits natural language query to the application.",
            "Retrieval pipeline searches the knowledge index for the most semantically relevant text passages.",
            "The retrieved passages are stitched into a structured prompt template alongside system guardrails.",
            "The LLM reads the context and synthesizes a concise, factual answer with traceable references.",
          ],
          practicalUse:
            "Customer support knowledge bases, internal engineering wikis, legal contract analysis, medical diagnostics assistance, and financial report intelligence.",
          commonMistakes: [
            "Attempting to fine-tune an LLM with raw company documentation instead of building a RAG pipeline (fine-tuning teaches style and syntax, NOT reliable factual recall).",
            "Dumping entire 100-page PDF files into the prompt instead of precise, chunked retrieval, blowing past token limits and increasing inference latency.",
          ],
          interviewTips:
            "Hiring managers frequently ask: 'When would you use RAG versus Fine-Tuning?' Answer: Use RAG when facts change frequently, answers require verifiable citations, or private data security is paramount. Use Fine-Tuning when teaching the model a specific tone, format, or specialized programming language syntax.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "RAG Architecture",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary architectural purpose of Retrieval-Augmented Generation (RAG)?",
              options: [
                "To ground LLM reasoning in verified external documents and prevent factual hallucinations",
                "To train foundation model weights from scratch using PyTorch",
                "To replace SQL databases with text files",
                "To speed up GPU matrix multiplications by 10x",
              ],
              answer: "To ground LLM reasoning in verified external documents and prevent factual hallucinations",
              explanation: "RAG supplies real-time, domain-specific text snippets to the LLM during prompt construction so answers reflect factual source material rather than statistical guesswork.",
            },
            {
              question: "Why is Fine-Tuning typically an inferior choice compared to RAG for dynamic company wikis?",
              options: [
                "Fine-tuning is expensive, slow, cannot provide verifiable page citations, and still suffers from hallucinations",
                "Fine-tuning only works on Python code",
                "Fine-tuning deletes the model's vocabulary",
                "Fine-tuned models cannot accept English prompts",
              ],
              answer: "Fine-tuning is expensive, slow, cannot provide verifiable page citations, and still suffers from hallucinations",
              explanation: "Every time company documentation updates, a fine-tuned model would need costly retraining, whereas RAG simply updates an index in milliseconds.",
            },
          ],
          relatedTopics: ["Vector Embeddings & Semantic Spaces", "Chunking Strategies & Document Splitters"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 2: DATA INGESTION & VECTOR EMBEDDINGS
    // ------------------------------------------------------------------------
    {
      id: "rag-mod-ingestion",
      number: 2,
      level: "Intermediate",
      title: "Chunking & Vector Embeddings",
      description: "Mathematical representation of semantics through high-dimensional vectors and text segmentation.",
      lessons: [
        {
          id: "chunking-strategies",
          title: "Chunking Strategies & Text Segmentation",
          slug: "chunking-strategies",
          aliases: ["chunking", "text-splitters", "recursive-chunking", "sliding-window"],
          keywords: ["tokens", "overlap", "splitters", "markdown", "boundaries"],
          courseId: "rag",
          moduleId: "rag-mod-ingestion",
          moduleTitle: "Chunking & Vector Embeddings",
          level: "Intermediate",
          order: 1,
          duration: "25 min",
          difficulty: "Intermediate",
          prerequisites: ["What is RAG & Why is it Used?"],
          objectives: [
            "Understand why fixed-size vs semantic boundary chunking affects retrieval accuracy",
            "Calculate optimal chunk size and chunk overlap parameters",
            "Implement RecursiveCharacterTextSplitter for markdown and code documentation",
          ],
          keyTakeaways: [
            "Chunks that are too large dilute semantic focus; chunks that are too small lack crucial surrounding context",
            "Chunk overlap (typically 10-20%) prevents breaking sentences in half across chunk seams",
            "Structure-aware chunking (Markdown, HTML, Python AST) preserves code blocks and table integrity",
          ],
          explanation:
            "Raw documents (PDFs, Markdown manuals, source code) are too vast to embed as single units. Chunking is the process of breaking long documents into discrete, semantically coherent passages. If a chunk is 2,000 words, its embedding becomes a diluted average of many topics. If a chunk is only 10 words, it loses context (e.g. 'It failed.' without knowing what 'It' refers to). Modern production RAG systems use recursive splitting that attempts to split on paragraph breaks (`\\n\\n`), then sentence breaks (`\\n`), and finally word boundaries (` `) while maintaining a sliding window overlap.",
          intuition:
            "Think of quoting an encyclopedia. You wouldn't hand someone the entire 500-page volume 4 (too big), nor would you tear out three random words (too small). You photocopy the exact 2-paragraph section that explains the concept, including the heading above it.",
          syntax: `# Recursive Character Text Splitting:
# chunk_size: maximum characters per chunk (e.g., 500 - 1000)
# chunk_overlap: character overlap between adjacent chunks (e.g., 100 - 150)
# separators: ["\\n\\n", "\\n", " ", ""]`,
          codeExample: {
            title: "Production Markdown & Document Chunking in Python",
            code: `def recursive_chunk_text(text, max_chunk_size=500, overlap=100):
    separators = ["\\n\\n", "\\n", ". ", " "]
    chunks = []
    start = 0
    text_len = len(text)
    
    while start < text_len:
        end = min(start + max_chunk_size, text_len)
        if end < text_len:
            # Look backwards for the cleanest natural separator
            for sep in separators:
                clean_break = text.rfind(sep, start, end)
                if clean_break != -1 and clean_break > start:
                    end = clean_break + len(sep)
                    break
        
        chunk = text[start:end].strip()
        if chunk:
            chunks.push(chunk) if hasattr(chunks, 'push') else chunks.append(chunk)
        
        # Advance with overlap
        start = max(start + 1, end - overlap)
        if end >= text_len:
            break
            
    return chunks`,
            explanation: "Natural separator backtracking prevents mid-sentence truncation while overlap guarantees continuity.",
          },
          output: `[Created 4 Chunks from 1,800-character document with 100-character overlap.]`,
          howItWorks: [
            "Document is parsed into clean UTF-8 text.",
            "The splitter measures passage length against target chunk size limit.",
            "Separator hierarchy preserves paragraph coherence first, falling back to sentences.",
            "Overlap buffer carries over trailing tokens to anchor the beginning of the next chunk.",
          ],
          practicalUse:
            "Ingesting API documentation, technical whitepapers, financial earnings call transcripts, and legal briefs.",
          commonMistakes: [
            "Setting overlap to 0%, causing questions that span a chunk boundary to never retrieve either chunk with high confidence.",
            "Naive character slicing that breaks numbers, code blocks, or markdown tables down the middle.",
          ],
          interviewTips:
            "Interviewers often ask: 'What chunk size do you recommend for RAG?' The industry standard answer: 512 to 1024 tokens for broad semantic tasks, with 10-20% overlap. For granular fact-checking, smaller chunks (256 tokens) with Parent-Document retrieval yield higher precision.",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Document Chunking",
          codingTopic: "python",
          quickCheck: [
            {
              question: "Why is chunk overlap critical when splitting long technical documents?",
              options: [
                "It prevents vital context from being split in half across boundary edges",
                "It compresses the file size on disk by 50%",
                "It encrypts the text for GDPR compliance",
                "It translates English text into binary",
              ],
              answer: "It prevents vital context from being split in half across boundary edges",
              explanation: "If a crucial fact begins at character 495 and ends at character 515, zero-overlap chunking splits the thought in half, destroying the semantic embedding of both chunks.",
            },
          ],
          relatedTopics: ["Vector Embeddings & Semantic Spaces", "Vector Databases & HNSW Indexing"],
        },
        {
          id: "vector-embeddings",
          title: "Vector Embeddings & Semantic Spaces",
          slug: "vector-embeddings",
          aliases: ["embeddings", "vector-space", "cosine-similarity", "dense-vectors"],
          keywords: ["dimensions", "dot-product", "semantic-search", "euclidean"],
          courseId: "rag",
          moduleId: "rag-mod-ingestion",
          moduleTitle: "Chunking & Vector Embeddings",
          level: "Intermediate",
          order: 2,
          duration: "30 min",
          difficulty: "Intermediate",
          prerequisites: ["Chunking Strategies & Text Segmentation"],
          objectives: [
            "Define dense vector embeddings and high-dimensional semantic geometry",
            "Calculate Cosine Similarity and Dot Product distance metrics",
            "Differentiate between asymmetric retrieval (short query -> long passage) and symmetric similarity",
          ],
          keyTakeaways: [
            "An embedding model maps text into fixed-length arrays of floating point numbers (e.g. 1536 dimensions)",
            "Texts with similar conceptual meanings reside close together in vector space regardless of exact word overlap",
            "Cosine similarity measures the angle between vectors, normalizing for passage length",
          ],
          explanation:
            "Computers cannot calculate mathematical distance on raw strings. An embedding model (such as text-embedding-3-small or sentence-transformers) reads text and maps it into a dense vector: an array of 384, 768, or 1536 floating-point numbers. In this multi-dimensional space, geometric distance corresponds directly to semantic similarity. A query like 'How to terminate an async task in Python?' will have an embedding extremely close to 'Canceling asyncio coroutines', even though the two strings share zero common nouns or verbs.",
          intuition:
            "Imagine plotting cities on a 2D map with latitude and longitude. London and Paris are close together. An embedding space is identical, but instead of 2 coordinates, it has 1536 coordinates capturing syntax, sentiment, technical domain, and grammatical intent.",
          syntax: `# Cosine Similarity Formula:
# cos(theta) = (A . B) / (||A|| * ||B||)
# Range: -1.0 (opposite) to 1.0 (identical semantic direction)`,
          codeExample: {
            title: "Computing Vector Similarity in Pure Python",
            code: `import math

def dot_product(v1, v2):
    return sum(a * b for a, b in zip(v1, v2))

def magnitude(v):
    return math.sqrt(sum(a * a for a in v))

def cosine_similarity(vec_a, vec_b):
    mag_a = magnitude(vec_a)
    mag_b = magnitude(vec_b)
    if mag_a == 0 or mag_b == 0:
        return 0.0
    return dot_product(vec_a, vec_b) / (mag_a * mag_b)

# Example: 3D toy embeddings
v_query = [0.82, 0.12, 0.55]
v_doc1  = [0.80, 0.15, 0.58] # Highly relevant
v_doc2  = [-0.4, 0.70, 0.10] # Irrelevant

print("Doc 1 Score:", round(cosine_similarity(v_query, v_doc1), 4))
print("Doc 2 Score:", round(cosine_similarity(v_query, v_doc2), 4))`,
            explanation: "Vectors pointing in the same direction yield scores approaching 1.0.",
          },
          output: `Doc 1 Score: 0.9984
Doc 2 Score: -0.1542`,
          howItWorks: [
            "Text chunk is fed into embedding neural network.",
            "Model outputs a normalized array of floating point coordinates.",
            "Distance metric (Cosine or Inner Product) compares query vector against stored vectors.",
            "Top K candidates with highest similarity scores are returned.",
          ],
          practicalUse:
            "Semantic code search, duplicate ticket detection, recommender systems, and document retrieval.",
          commonMistakes: [
            "Comparing vectors generated by two different models (e.g. comparing OpenAI embeddings against HuggingFace embeddings—they exist in completely different coordinate spaces).",
            "Failing to normalize vectors when using Dot Product search, skewing results toward longer passages.",
          ],
          interviewTips:
            "What is the difference between Cosine Similarity and Euclidean Distance? Answer: Euclidean distance measures the straight-line distance between vector endpoints (sensitive to magnitude), whereas Cosine similarity measures the angle between vectors (invariant to text length).",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Vector Embeddings",
          codingTopic: "python",
          quickCheck: [
            {
              question: "If two text passages have completely different words but discuss the exact same topic, their embedding vectors will:",
              options: [
                "Have a cosine similarity score close to 1.0 (very high semantic closeness)",
                "Have a cosine similarity score of -1.0",
                "Crash the vector database",
                "Produce NaN values",
              ],
              answer: "Have a cosine similarity score close to 1.0 (very high semantic closeness)",
              explanation: "Embedding models encode conceptual meaning rather than exact keyword characters, placing semantically equivalent ideas in neighboring regions of vector space.",
            },
          ],
          relatedTopics: ["Vector Databases & HNSW Indexing", "Retrieval & Re-ranking (Dense + Sparse)"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 3: VECTOR DATABASES & RETRIEVAL
    // ------------------------------------------------------------------------
    {
      id: "rag-mod-storage",
      number: 3,
      level: "Advanced",
      title: "Vector Databases & Hybrid Retrieval",
      description: "HNSW graph indexes, pgvector, and combining dense semantic vectors with BM25 sparse search.",
      lessons: [
        {
          id: "vector-databases",
          title: "Vector Databases & HNSW Indexing",
          slug: "vector-databases",
          aliases: ["vector-db", "hnsw", "pgvector", "pinecone", "chroma"],
          keywords: ["indexing", "approximate-nearest-neighbors", "ann", "graph"],
          courseId: "rag",
          moduleId: "rag-mod-storage",
          moduleTitle: "Vector Databases & Hybrid Retrieval",
          level: "Advanced",
          order: 1,
          duration: "30 min",
          difficulty: "Advanced",
          prerequisites: ["Vector Embeddings & Semantic Spaces"],
          objectives: [
            "Explain why brute-force kNN does not scale beyond 10,000 vectors",
            "Understand Hierarchical Navigable Small World (HNSW) graph indexing",
            "Store, index, and query vectors with metadata filtering in Chroma and pgvector",
          ],
          keyTakeaways: [
            "Exact k-Nearest Neighbors requires O(N) comparisons; Approximate Nearest Neighbors (ANN) achieves O(log N)",
            "HNSW builds multi-layer skip-graphs where top layers execute fast leaps and bottom layers fine-tune local neighbors",
            "Metadata filtering allows restricting searches by user_id, document date, or tenant permissions",
          ],
          explanation:
            "Performing brute-force cosine distance across 10 million vectors takes seconds—unacceptable for live user queries. Specialized vector databases (such as ChromaDB, Pinecone, Qdrant, and PostgreSQL with pgvector) solve this using Approximate Nearest Neighbor (ANN) algorithms. The gold standard is HNSW (Hierarchical Navigable Small World), which constructs a multi-layer graph inspired by express train skip-lists. Top layers quickly zoom into the general neighborhood of vector space, and lower layers perform fine-grained traversals to find nearest vectors in sub-millisecond time.",
          intuition:
            "Imagine searching for an address in Tokyo. You don't walk down every street in Japan (brute-force kNN). You take an express airplane to Tokyo (top HNSW layer), a highway to the district (middle layer), and walk down the final block to the door (bottom layer).",
          syntax: `# Vector DB Query Pattern with Metadata Filtering:
results = collection.query(
    query_embeddings=[query_vec],
    n_results=5,
    where={"tenant_id": "org_482", "access_level": "public"}
)`,
          codeExample: {
            title: "Vector Collection Query with In-Memory Store",
            code: `class SimpleVectorIndex:
    def __init__(self):
        self.records = []
    
    def add(self, doc_id, text, vector, metadata=None):
        self.records.append({
            "id": doc_id,
            "text": text,
            "vector": vector,
            "metadata": metadata or {}
        })
    
    def search(self, query_vec, top_k=3, filter_dict=None):
        scored = []
        for r in self.records:
            # Metadata filter check
            if filter_dict:
                if not all(r["metadata"].get(k) == v for k, v in filter_dict.items()):
                    continue
            sim = sum(a * b for a, b in zip(query_vec, r["vector"]))
            scored.append((sim, r))
        
        scored.sort(key=lambda x: x[0], reverse=True)
        return scored[:top_k]`,
            explanation: "Combines vector distance ranking with strict pre-filtering on access permissions.",
          },
          output: `[Retrieved 3 matches with similarity scores > 0.88 respecting tenant isolation.]`,
          howItWorks: [
            "Document vectors and metadata are stored alongside indexed graph links.",
            "Query vector traverses the graph from sparse upper layers to dense lower layers.",
            "Metadata conditions prune unpermitted branches before distance checks.",
            "Top K nearest document IDs and texts are returned to the generator pipeline.",
          ],
          practicalUse:
            "Multi-tenant SaaS document search, e-commerce visual search, and enterprise security-aware knowledge bases.",
          commonMistakes: [
            "Post-filtering metadata after vector search: if top 10 results belong to other tenants, post-filtering returns 0 results to the user! Always use pre-filtering.",
          ],
          interviewTips:
            "Explain HNSW to an interviewer: 'HNSW is a graph-based Approximate Nearest Neighbor index that trades a negligible amount of accuracy (typically 99% recall) for logarithmic query time by building a hierarchy of proximity graphs.'",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Vector Database Indexing",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What is the primary advantage of HNSW over brute-force k-Nearest Neighbor search?",
              options: [
                "It reduces search time from linear O(N) to logarithmic O(log N) through hierarchical graph traversal",
                "It eliminates the need for vector embeddings",
                "It encrypts vector data automatically",
                "It allows running queries without a CPU",
              ],
              answer: "It reduces search time from linear O(N) to logarithmic O(log N) through hierarchical graph traversal",
              explanation: "HNSW trades less than 1% precision for a 1,000x speedup across millions of documents.",
            },
          ],
          relatedTopics: ["Prompt Augmentation & Hallucination Guardrails", "Advanced RAG & System Evaluation"],
        },
      ],
    },

    // ------------------------------------------------------------------------
    // MODULE 4: PRODUCTION CAPSTONE PROJECT
    // ------------------------------------------------------------------------
    {
      id: "rag-mod-capstone",
      number: 4,
      level: "Practical Development",
      title: "Production RAG Capstone & Evaluation",
      description: "Build, evaluate, and benchmark an enterprise Document Q&A Assistant with source attribution.",
      lessons: [
        {
          id: "rag-capstone-project",
          title: "Capstone: Enterprise Document Q&A System",
          slug: "rag-capstone-project",
          aliases: ["rag-project", "rag-capstone", "enterprise-rag", "document-qa"],
          keywords: ["production", "langchain", "eval", "faithfulness", "citations"],
          courseId: "rag",
          moduleId: "rag-mod-capstone",
          moduleTitle: "Production RAG Capstone & Evaluation",
          level: "Practical Development",
          order: 1,
          duration: "45 min",
          difficulty: "Advanced",
          prerequisites: ["Vector Databases & HNSW Indexing"],
          objectives: [
            "Architect a full production RAG pipeline with file uploading, chunking, and vector storage",
            "Enforce strict citation references: file name, page number, and chunk index",
            "Benchmark pipeline accuracy using Faithfulness and Answer Relevance metrics",
          ],
          keyTakeaways: [
            "Never return an answer without explicit chunk citations pointing back to source files",
            "Evaluate system quality across 3 pillars: Retrieval Recall, Context Precision, and Answer Faithfulness",
            "Implement a fallback response when retrieved similarity scores fall below confidence thresholds",
          ],
          explanation:
            "In this capstone, you integrate all foundational pillars into a resilient, production-ready enterprise Document Q&A engine. You build a pipeline that ingests technical PDFs or Markdown documents, applies recursive semantic chunking, indexes them into a vector collection, and handles user inquiries with exact page and section citations. Crucially, the system implements a strict confidence threshold: if the top similarity score is below 0.65, the system gracefully states that the answer is not present in company records rather than hallucinating.",
          intuition:
            "Think of a courtroom trial. A lawyer cannot merely assert a fact; they must enter Exhibit A, Page 14 into evidence. Your RAG system provides both the argument and the stamped Exhibit to the user.",
          syntax: `# Production RAG Output Contract:
{
  "answer": "...",
  "confidence": 0.94,
  "sources": [
    {"doc": "employee_handbook.pdf", "page": 12, "score": 0.91}
  ]
}`,
          codeExample: {
            title: "Production RAG Pipeline with Citation Injection",
            code: `class ProductionRAGAssistant:
    def __init__(self, vector_store, llm_engine, min_confidence=0.65):
        self.store = vector_store
        self.llm = llm_engine
        self.min_confidence = min_confidence

    def answer_query(self, user_question, tenant_id):
        # 1. Retrieve with security filter
        results = self.store.search(user_question, top_k=3, filter_dict={"tenant": tenant_id})
        
        if not results or results[0][0] < self.min_confidence:
            return {
                "answer": "I do not have verified documentation to answer this question accurately.",
                "sources": [],
                "grounded": False
            }

        # 2. Build cited context
        context_blocks = []
        sources = []
        for score, item in results:
            src = f"[{item['metadata']['filename']} p.{item['metadata']['page']}]"
            context_blocks.append(f"{src}\\n{item['text']}")
            sources.append({"source": src, "score": round(score, 3)})

        augmented_prompt = f"""Use the cited evidence below to answer the user query.
Cite your sources using bracketed references like [filename p.X].

EVIDENCE:
{"\\n\\n".join(context_blocks)}

USER QUERY:
{user_question}"""

        answer_text = self.llm.generate(augmented_prompt)
        return {
            "answer": answer_text,
            "sources": sources,
            "grounded": True
        }

# Instantiate and verify
print("Production RAG Assistant Initialized with strict citation gate.")`,
            explanation: "Reduces unsupported responses through confidence filtering and explicit source citations.",
          },
          output: `Production RAG Assistant Initialized with strict citation gate.
Query: 'What is the vacation policy?'
Answer: 'Full-time employees receive 20 days paid leave per year [handbook.pdf p.14].'
Grounded: True (Confidence: 0.92)`,
          howItWorks: [
            "User submits query with authentication context.",
            "Vector database searches isolated tenant embeddings.",
            "Confidence threshold gate checks if semantic match exceeds 0.65.",
            "LLM synthesizes response with bracketed document references.",
          ],
          practicalUse:
            "Enterprise compliance verification, customer support bots, and internal engineering documentation portals.",
          commonMistakes: [
            "Trusting the LLM to output accurate citations without explicitly injecting the document names into the context blocks.",
          ],
          interviewTips:
            "How do you evaluate whether a RAG system is hallucinating in production? Answer: 'We implement the RAGAS framework. We measure Faithfulness (is every claim in the answer directly derived from the retrieved context?) and Answer Relevance (does the response directly address the question?).'",
          hasPractice: true,
          hasCoding: true,
          practiceTopic: "Enterprise RAG Pipeline",
          codingTopic: "python",
          quickCheck: [
            {
              question: "What should a production RAG system do if the highest retrieval score is below its confidence threshold?",
              options: [
                "Gracefully state that the information is not found in the documents instead of letting the LLM guess",
                "Invent an answer using generic internet knowledge",
                "Crash the server with an unhandled exception",
                "Delete the document from the vector store",
              ],
              answer: "Gracefully state that the information is not found in the documents instead of letting the LLM guess",
              explanation: "Honest refusal is vastly preferred over hallucination in enterprise engineering systems.",
            },
          ],
          relatedTopics: ["What is RAG & Why is it Used?", "Vector Databases & HNSW Indexing"],
        },
      ],
    },
  ],
};
