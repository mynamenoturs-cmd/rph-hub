# Weekly Word preview
Branch test/ai-erph-workflow-pilot only. No production changes.

Open the existing demo from a local static HTTP server in an isolated checkout:
```sh
python -m http.server 8000
```
Visit http://localhost:8000/experimental/ai-generation-panel.html . This is a development test only; the eventual hosted app will not need a local computer. Generate the mock week, review each of the four teaching lessons, and select Muat turun Word mingguan. The downloaded document is an actual OOXML .docx, watermarked SIMULASI in text. The synthetic RPT/DSKP/book identifiers are not official curriculum.

Test:
```sh
node tests/ai-weekly-docx.test.mjs
```
Checks verify ZIP CRCs, the central directory, required OOXML parts, teacher edits, locked source tasks, differentiation, PBD, reflection left blank and approval invalidation. Browser and Word rendering have not been validated by these tests.

## Cloudflare preview
Do not merge or deploy main. A static preview can host the experimental HTML and its modules, but this only runs the synthetic fixture. A real AI preview requires a separate Worker with the official Agents SDK version pinned and validated, AI binding or an explicitly approved custom provider, trusted authenticated source resolver, owner-scoped job service and enforced quota reservations. No provider secrets in HTML. No production source records or actual Classroom assignments during initial testing. No automatic Google Drive upload or submission. The experimental exporter uses a separate preview-only format; integrate with the existing canonical RPH record/export contract before production.
