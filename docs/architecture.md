# Architecture Diagram

```mermaid
flowchart TD
    A["Setup Screen"] --> B["POST /api/interview/start"]
    B --> C["In-memory Session Store"]
    B --> D["Gemini Interviewer Mode"]
    D --> A1["First Interview Question"]

    E["Interview Screen"] --> F["POST /api/interview/respond"]
    F --> C
    F --> G["Gemini Evaluator Mode"]
    G --> H["Zod Validation / Retry Repair"]
    H --> I["Airtable REST API"]
    F --> D
    D --> J["Next Question"]

    E --> K["POST /api/interview/end"]
    K --> C
    K --> L["Gemini Debrief Summary"]
    L --> M["Debrief Screen"]
    M --> N["Retry Airtable Sync / Export JSON"]
```
