-- BACKLOG 3.79 part 2, follow-up to 20270101210000: every foreign key of public.contract_lines gets an index that leads with
-- its own columns (tests/integration/index-hygiene.test.ts). The document key is (document_id, project_id) and the maker is
-- created_by; the (document_id, position) index stays for reading a contract's lines in order. Additive only.

CREATE INDEX contract_lines_document_project_idx ON public.contract_lines (document_id, project_id);
CREATE INDEX contract_lines_created_by_idx ON public.contract_lines (created_by);
